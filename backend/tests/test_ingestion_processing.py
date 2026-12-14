import gzip
from io import BytesIO
import hashlib
import json
import zipfile
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import pandas as pd
import pytest

from app.models import (
    ConsentStatus,
    HistoricalConditions,
    HistoricalConditionsSample,
    HistoricalConditionsSource,
    InboundEmail,
)
from app.normalization.track_normalizer import CANONICAL_TRACK_COLUMNS
from app.repositories.activities import ActivityRepository
from app.repositories.boats import BoatRepository
from app.repositories.sailors import SailorRepository
from app.repositories.sessions import SessionRepository
from app.services.ingestion_history import (
    DEFAULT_HISTORY_PATH,
    IngestionHistory,
)
from app.services.ingestion_processing import (
    process_provider_email,
    reprocess_ingestion,
)
from app.services.session_enrichment import SessionEnrichmentService
from app.session_context_providers.geocoding import GeographicContext
from app.services.maneuver_analytics import (
    MANEUVER_ALGORITHM_VERSION,
    get_or_generate_maneuver_analytics,
)
from app.storage.maneuver_analytics_storage import ManeuverAnalyticsStorage
from app.storage.track_storage import TrackStorage


FIXTURE_PATH = (
    Path(__file__).parent / "fixtures" / "vakaros-demo.csv.gz"
)
FILENAME = "vakaros-demo.csv.gz"
SAILOR_ID = "30000000-0000-4000-8000-000000000001"
BOAT_ID = "40000000-0000-4000-8000-000000000001"
SAILORS = [
    {
        "id": SAILOR_ID,
        "email": "sailor-a@example.com",
        "name": "Sailor A",
        "default_boat_id": BOAT_ID,
    }
]
BOATS = [
    {
        "id": BOAT_ID,
        "name": "Demo Boat A",
        "sailing_class": "Snipe",
        "sail_number": "DEMO-1001",
    }
]


def test_default_history_path_is_persistent_data() -> None:
    assert DEFAULT_HISTORY_PATH == (
        Path(__file__).resolve().parents[1]
        / "test-data"
        / "ingestion_history.json"
    )


def test_historical_gmail_records_are_migrated_in_place(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    legacy_records = [
        {
            "provider": "gmail",
            "provider_message_id": "legacy-message",
            "processed_at": "2031-06-18T10:00:00+00:00",
            "status": "processed",
            "activity_id": "activity-1",
        }
    ]
    history_path = temporary_json_file("legacy-history", legacy_records)
    history = IngestionHistory(history_path)

    migrated = history.records()
    assert migrated[0]["provider_message_id"] == "legacy-message"
    assert migrated[0]["status"] == "processed"
    assert migrated[0]["activity_id"] == "activity-1"
    assert migrated[0]["session_id"] is None
    assert migrated[0]["disposition"] == "active"
    assert migrated[0]["last_attempt_at"] == legacy_records[0]["processed_at"]
    assert history_path.exists()
    assert IngestionHistory(history_path).records() == migrated


def test_unknown_disposition_is_rejected_as_malformed_persistence(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    path = temporary_json_file("malformed-history", [{
        "id": "record-1", "provider": "ovh", "provider_message_id": "message", "sender_email": None,
        "received_at": None, "attachment_name": None, "attachment_sha256": None, "original_file": None,
        "status": "failed", "disposition": "deleted", "attempts": 0, "last_attempt_at": None,
        "last_error": None, "activity_id": None, "session_id": None,
    }])

    with pytest.raises(ValueError, match="Malformed ingestion record"):
        IngestionHistory(path).records()


def test_missing_runtime_history_does_not_import_other_path(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    unrelated = temporary_json_file("legacy-history", [{"provider": "ovh"}])
    runtime_path = unrelated.with_name("private-runtime") / "ingestion_history.json"
    history = IngestionHistory(runtime_path)
    assert history.records() == []
    assert not runtime_path.exists()
    assert unrelated.exists()


def _email(
    attachment_bytes: bytes,
    sender_email: str = "sailor-a@example.com",
    provider_message_id: str = "456:1",
    filename: str = FILENAME,
    subject: str | None = None,
) -> InboundEmail:
    return InboundEmail(
        sender_email=sender_email,
        subject=filename if subject is None else subject,
        attachment_filename=filename,
        attachment_bytes=attachment_bytes,
        provider_message_id=provider_message_id,
    )


def _repositories(
    temporary_json_file: Callable[[str, object], Path],
) -> tuple[
    SailorRepository,
    BoatRepository,
    ActivityRepository,
    SessionRepository,
    IngestionHistory,
]:
    return (
        SailorRepository(temporary_json_file("sailors", SAILORS)),
        BoatRepository(temporary_json_file("boats", BOATS)),
        ActivityRepository(temporary_json_file("activities", [])),
        SessionRepository(temporary_json_file("sessions", [])),
        IngestionHistory(temporary_json_file("ingestion-history", [])),
    )


def test_provider_and_message_id_deduplicate_ingestion(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    email = _email(FIXTURE_PATH.read_bytes())

    first = process_provider_email(
        "ovh", email, sailors, boats, activities, sessions, history
    )
    second = process_provider_email(
        "ovh", email, sailors, boats, activities, sessions, history
    )

    assert first is not None
    assert first.sailor_created is False
    assert first.activity.track_file == (
        f"tracks/{first.activity.id}.csv.gz"
    )
    assert (activities.path.parent / first.activity.track_file).exists()
    archived_original = (
        activities.path.parent
        / "originals"
        / first.activity.id
        / first.activity.original_filename
    )
    assert archived_original.read_bytes() == email.attachment_bytes
    analytics = ManeuverAnalyticsStorage(activities.path.parent)
    artifact = analytics.read(first.activity.id)
    assert artifact["activity_id"] == first.activity.id
    assert artifact["algorithm_version"] == MANEUVER_ALGORITHM_VERSION
    assert artifact["track_sha256"] == hashlib.sha256(
        TrackStorage(activities.path.parent)
        .track_path(first.activity.id)
        .read_bytes()
    ).hexdigest()
    assert second is None
    assert history.records()[0]["disposition"] == "active"


def test_eager_analytics_failure_preserves_ingestion_and_lazy_recovers(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    def fail_generation(*_args, **_kwargs):
        raise RuntimeError("derived analytics failed")

    monkeypatch.setattr(
        "app.services.ingestion_processing.get_or_generate_maneuver_analytics",
        fail_generation,
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.activity.track_file is not None
    assert TrackStorage(activities.path.parent).track_path(
        result.activity.id
    ).exists()
    assert result.activity.id in result.session_match.session.activity_ids
    assert sessions.get_by_id(result.session_match.session.id) is not None
    record = history.records()[0]
    assert record["status"] == "processed"
    assert record["last_error"] is None
    analytics = ManeuverAnalyticsStorage(activities.path.parent)
    assert not analytics.artifact_path(result.activity.id).exists()

    recovered = get_or_generate_maneuver_analytics(
        result.activity.id,
        TrackStorage(activities.path.parent),
        analytics,
    )

    assert recovered["activity_id"] == result.activity.id
    assert analytics.read(result.activity.id) == recovered


def test_new_session_complete_context_failure_preserves_processed_ingestion(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    class FailingGeocoder:
        def reverse(self, _latitude, _longitude):
            raise TimeoutError("geocoding unavailable")

    conditions_calls = 0

    class FailingConditions:
        def fetch(self, *_args):
            nonlocal conditions_calls
            conditions_calls += 1
            raise TimeoutError("conditions unavailable")

    def service_factory(current_sessions, current_activities):
        service = SessionEnrichmentService(
            current_sessions,
            current_activities,
            geocoding=FailingGeocoder(),
            conditions=FailingConditions(),
        )
        return service

    monkeypatch.setattr(
        "app.services.ingestion_processing.automatic_session_enrichment_service",
        service_factory,
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.session_match.status == "created"
    assert result.session_match.session.location_label is None
    assert result.session_match.session.historical_conditions is None
    assert conditions_calls == 1
    assert history.records()[0]["status"] == "processed"
    assert history.records()[0]["last_error"] is None


def test_new_session_automatically_persists_geoapify_context_from_creator_start(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    calls: list[tuple[float, float]] = []
    conditions_calls: list[tuple[float, float, datetime, datetime]] = []

    class Geocoder:
        def reverse(self, latitude, longitude):
            calls.append((latitude, longitude))
            return GeographicContext(
                label="Valencia",
                region="Comunitat Valenciana",
                country="España",
                country_code="es",
                provider="geoapify",
                resolved_at=datetime(2026, 10, 18, 10, tzinfo=timezone.utc),
            )

    class Conditions:
        def fetch(self, latitude, longitude, coverage_start, coverage_end, _session_end):
            conditions_calls.append((latitude, longitude, coverage_start, coverage_end))
            return HistoricalConditions(
                coverage_start=coverage_start,
                coverage_end=coverage_end,
                requested_latitude=latitude,
                requested_longitude=longitude,
                weather_source=HistoricalConditionsSource(
                    provider="open-meteo",
                    route="forecast",
                    retrieved_at=datetime(2026, 10, 18, 10, tzinfo=timezone.utc),
                    grid_latitude=latitude,
                    grid_longitude=longitude,
                ),
                marine_source=None,
                hourly=[HistoricalConditionsSample(
                    time=result_time,
                    air_temperature_c=23,
                )],
            )

    result_time = datetime(2026, 10, 17, 10, tzinfo=timezone.utc)

    monkeypatch.setattr(
        "app.services.ingestion_processing.automatic_session_enrichment_service",
        lambda current_sessions, current_activities: SessionEnrichmentService(
            current_sessions,
            current_activities,
            geocoding=Geocoder(),
            conditions=Conditions(),
        ),
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert calls == [(result.activity.start_lat, result.activity.start_lon)]
    assert result.session_match.session.location_label == "Valencia"
    assert len(conditions_calls) == 1
    persisted = sessions.get_by_id(result.session_match.session.id)
    assert persisted is not None
    assert persisted.location_source_activity_id == result.activity.id
    assert persisted.historical_conditions is not None
    assert history.records()[0]["status"] == "processed"


def test_existing_session_does_not_trigger_automatic_context_enrichment(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    calls = 0

    class Conditions:
        def fetch(self, *_args):
            nonlocal calls
            calls += 1
            return None

    monkeypatch.setattr(
        "app.services.ingestion_processing.automatic_session_enrichment_service",
        lambda current_sessions, current_activities: SessionEnrichmentService(
            current_sessions,
            current_activities,
            conditions=Conditions(),
        ),
    )

    first = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), provider_message_id="456:auto-1"),
        sailors, boats, activities, sessions, history,
    )
    second = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), provider_message_id="456:auto-2"),
        sailors, boats, activities, sessions, history,
    )

    assert first is not None and first.session_match.status == "created"
    assert second is not None and second.session_match.status == "already assigned"
    assert calls == 1


def _distinct_fixture_bytes() -> bytes:
    """Same track, different attachment bytes, so it becomes a separate Activity."""
    return gzip.compress(gzip.decompress(FIXTURE_PATH.read_bytes()), mtime=1)


def _geographic_context(
    label: str | None,
    country: str | None,
    region: str | None = None,
    country_code: str | None = None,
) -> GeographicContext:
    return GeographicContext(
        label=label,
        region=region,
        country=country,
        country_code=country_code,
        provider="geoapify",
        resolved_at=datetime(2026, 10, 18, 10, tzinfo=timezone.utc),
    )


def _install_queued_geocoder(
    monkeypatch: pytest.MonkeyPatch,
    results: list[object],
) -> tuple[list[tuple[float, float]], list[int]]:
    calls: list[tuple[float, float]] = []
    conditions_calls: list[int] = []

    class Geocoder:
        def reverse(self, latitude, longitude):
            calls.append((latitude, longitude))
            result = results.pop(0)
            if isinstance(result, Exception):
                raise result
            return result

    class Conditions:
        def fetch(self, *_args):
            conditions_calls.append(1)
            return None

    monkeypatch.setattr(
        "app.services.ingestion_processing.automatic_session_enrichment_service",
        lambda current_sessions, current_activities: SessionEnrichmentService(
            current_sessions,
            current_activities,
            geocoding=Geocoder(),
            conditions=Conditions(),
        ),
    )
    return calls, conditions_calls


def test_match_into_existing_session_completes_missing_city(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    calls, conditions_calls = _install_queued_geocoder(monkeypatch, [
        _geographic_context(None, "Spain"),
        _geographic_context("Valencia", "spain ", "Comunitat Valenciana", "es"),
    ])

    first = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), provider_message_id="456:c-1"),
        sailors, boats, activities, sessions, history,
    )
    second = process_provider_email(
        "ovh", _email(_distinct_fixture_bytes(), provider_message_id="456:c-2"),
        sailors, boats, activities, sessions, history,
    )

    assert first is not None and first.session_match.status == "created"
    assert second is not None and second.session_match.status == "matched"
    assert second.activity.id != first.activity.id
    assert calls == [
        (first.activity.start_lat, first.activity.start_lon),
        (second.activity.start_lat, second.activity.start_lon),
    ]
    assert conditions_calls == [1]
    assert second.session_match.session.location_label == "Valencia"
    persisted = sessions.get_by_id(first.session_match.session.id)
    assert persisted is not None
    assert persisted.activity_ids == [first.activity.id, second.activity.id]
    assert (
        persisted.location_label, persisted.location_region,
        persisted.location_country, persisted.location_country_code,
        persisted.location_source_activity_id,
    ) == ("Valencia", "Comunitat Valenciana", "spain ", "es", second.activity.id)


def test_match_into_session_with_city_does_not_call_geocoding(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    calls, conditions_calls = _install_queued_geocoder(monkeypatch, [
        _geographic_context("Valencia", "Spain"),
    ])

    first = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), provider_message_id="456:k-1"),
        sailors, boats, activities, sessions, history,
    )
    second = process_provider_email(
        "ovh", _email(_distinct_fixture_bytes(), provider_message_id="456:k-2"),
        sailors, boats, activities, sessions, history,
    )

    assert first is not None and second is not None
    assert second.session_match.status == "matched"
    assert len(calls) == 1
    assert conditions_calls == [1]
    persisted = sessions.get_by_id(first.session_match.session.id)
    assert persisted is not None
    assert persisted.location_source_activity_id == first.activity.id


def test_match_time_geocoding_failure_keeps_ingestion_and_membership(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    calls, conditions_calls = _install_queued_geocoder(monkeypatch, [
        _geographic_context(None, "Spain"),
        TimeoutError("geocoding unavailable"),
    ])

    first = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), provider_message_id="456:f-1"),
        sailors, boats, activities, sessions, history,
    )
    second = process_provider_email(
        "ovh", _email(_distinct_fixture_bytes(), provider_message_id="456:f-2"),
        sailors, boats, activities, sessions, history,
    )

    assert first is not None and second is not None
    assert second.session_match.status == "matched"
    assert len(calls) == 2
    assert conditions_calls == [1]
    persisted = sessions.get_by_id(first.session_match.session.id)
    assert persisted is not None
    assert persisted.activity_ids == [first.activity.id, second.activity.id]
    assert persisted.location_label is None
    assert persisted.location_country == "Spain"
    assert persisted.location_source_activity_id == first.activity.id
    assert [record["status"] for record in history.records()] == [
        "processed", "processed",
    ]


def test_eager_analytics_selects_low_without_hdg_when_movement_is_usable(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    frame = pd.read_csv(FIXTURE_PATH, compression="gzip")
    frame["hdg_true"] = None
    attachment_bytes = gzip.compress(
        frame.to_csv(index=False).encode("utf-8")
    )

    result = process_provider_email(
        "ovh",
        _email(attachment_bytes),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert history.records()[0]["status"] == "processed"
    artifact = ManeuverAnalyticsStorage(activities.path.parent).read(
        result.activity.id
    )
    assert artifact["status"] == "available"
    assert artifact["detector_mode"] == "LOW"
    assert artifact["signal_basis"] == ["cog", "sog"]
    assert len(artifact["maneuvers"]) == 9


def test_arbitrary_subject_preserves_downstream_activity_and_session_flow(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    subject = "SHIMASAIL track ult. día track H. Reina."
    filename = "SHIMASAIL 5-7-2026.csv"
    pilot_sailor, _ = sailors.find_or_create_by_email("sailor@example.com")
    sailors.replace(
        replace(pilot_sailor, consent_status=ConsentStatus.ACTIVE)
    )

    result = process_provider_email(
        "ovh",
        _email(
            gzip.decompress(FIXTURE_PATH.read_bytes()),
            sender_email="sailor@example.com",
            provider_message_id="456:pilot-message",
            filename=filename,
            subject=subject,
        ),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.sailor.email == "sailor@example.com"
    assert result.activity.original_filename == filename
    assert result.activity.sample_count == 3613
    assert result.activity.id in result.session_match.session.activity_ids
    assert history.find_provider_message("ovh", "456:pilot-message")[
        "status"
    ] == "processed"


def test_vkx_uses_existing_activity_track_session_and_raw_dedup_pipeline(
    temporary_json_file: Callable[[str, object], Path],
    vakaros_vkx_bytes: bytes,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    first_email = _email(
        vakaros_vkx_bytes,
        provider_message_id="ovh-vkx-1",
        filename="Atlas.vkx",
        subject="Informational note.csv",
    )

    first = process_provider_email(
        "ovh",
        first_email,
        sailors,
        boats,
        activities,
        sessions,
        history,
    )
    second = process_provider_email(
        "ovh",
        _email(
            vakaros_vkx_bytes,
            provider_message_id="ovh-vkx-2",
            filename="Atlas.vkx",
            subject="Another note",
        ),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert first is not None
    assert second is not None
    assert first.activity.source == "vakaros"
    assert first.activity_created is True
    assert second.activity_created is False
    assert second.activity.id == first.activity.id
    assert first.activity.id in first.session_match.session.activity_ids
    assert second.session_match.session.id == first.session_match.session.id
    track = TrackStorage(activities.path.parent).read_normalized_track(
        first.activity.id
    )
    assert list(track.columns) == CANONICAL_TRACK_COLUMNS
    quaternions = track.loc[
        0,
        ["quat_w", "quat_x", "quat_y", "quat_z"],
    ].tolist()
    assert quaternions == pytest.approx([0.5, 0.1, -0.2, 0.8])
    assert len(activities.all()) == 1
    assert len(sessions.all()) == 1
    assert len(history.records()) == 2


def test_vkx_zip_preserves_received_identity_and_reprocesses(
    temporary_json_file: Callable[[str, object], Path],
    vakaros_vkx_shift_angle_bytes: bytes,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    output = BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        archive.writestr("Atlas.vkx", vakaros_vkx_shift_angle_bytes, compress_type=zipfile.ZIP_DEFLATED)
    content = output.getvalue()
    first = process_provider_email(
        "ovh", _email(content, provider_message_id="zip-1", filename="Atlas.vkx.zip"),
        sailors, boats, activities, sessions, history,
    )
    second = process_provider_email(
        "ovh", _email(content, provider_message_id="zip-2", filename="Atlas.vkx.zip"),
        sailors, boats, activities, sessions, history,
    )
    assert first is not None and second is not None
    assert first.activity_created and not second.activity_created
    assert second.activity.id == first.activity.id
    assert first.activity.device_name == "Atlas"
    assert first.activity.original_filename == "Atlas.vkx.zip"
    assert first.activity.attachment_sha256 == hashlib.sha256(content).hexdigest()
    assert len(first.activity.shift_angle_observations) == 3
    record = history.find_provider_message("ovh", "zip-1")
    assert (activities.path.parent / record["original_file"]).read_bytes() == content
    updated = reprocess_ingestion(record["id"], sailors, boats, activities, sessions, history)
    assert updated["status"] == "processed"
    assert updated["activity_id"] == first.activity.id
    assert len(activities.all()) == 1


def test_vkx_email_reprocess_replaces_legacy_observations_without_changing_context(
    temporary_json_file: Callable[[str, object], Path],
    vakaros_vkx_shift_angle_bytes: bytes,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    first = process_provider_email(
        "ovh", _email(vakaros_vkx_shift_angle_bytes, provider_message_id="vkx-1", filename="Atlas.vkx"),
        sailors, boats, activities, sessions, history,
    )
    assert first is not None
    activity_id = first.activity.id
    session_id = first.session_match.session.id
    assert len(first.activity.race_timer_events) == 2
    assert len(first.activity.line_positions) == 2
    assert len(first.activity.shift_angle_observations) == 3
    activities.update_context_for_sailor(first.sailor.id, activity_id, boat_id=None, device_label="Race watch")

    historical = json.loads(activities.path.read_text(encoding="utf-8"))
    historical[0].pop("race_timer_events")
    historical[0].pop("line_positions")
    historical[0].pop("shift_angle_observations")
    activities.path.write_text(json.dumps(historical), encoding="utf-8")
    duplicate = process_provider_email(
        "ovh", _email(vakaros_vkx_shift_angle_bytes, provider_message_id="vkx-2", filename="Atlas.vkx"),
        sailors, boats, activities, sessions, history,
    )
    assert duplicate is not None and not duplicate.activity_created
    assert duplicate.activity.id == activity_id
    assert duplicate.activity.race_timer_events == duplicate.activity.line_positions == []
    assert duplicate.activity.shift_angle_observations == []

    ingestion_id = history.find_provider_message("ovh", "vkx-1")["id"]
    for expected_attempts in (2, 3):
        updated = reprocess_ingestion(ingestion_id, sailors, boats, activities, sessions, history)
        assert updated["status"] == "processed"
        assert updated["attempts"] == expected_attempts
        assert updated["activity_id"] == activity_id
        assert updated["session_id"] == session_id
        persisted = activities.get_by_id(activity_id)
        assert persisted.boat_id is None and persisted.device_label == "Race watch"
        assert len(persisted.race_timer_events) == 2
        assert len(persisted.line_positions) == 2
        assert len(persisted.shift_angle_observations) == 3
        assert persisted.shift_angle_observations[0] == persisted.shift_angle_observations[2]
        assert persisted.race_timer_events[0].timestamp.microsecond == 789000
    assert len(activities.all()) == len(sessions.all()) == 1


def test_vkx_ingestion_reprocess_clears_shift_observations_when_source_has_none(
    temporary_json_file: Callable[[str, object], Path],
    vakaros_vkx_observations_bytes: bytes,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    first = process_provider_email(
        "ovh", _email(vakaros_vkx_observations_bytes, provider_message_id="vkx-empty", filename="Atlas.vkx"),
        sailors, boats, activities, sessions, history,
    )
    assert first is not None
    records = json.loads(activities.path.read_text(encoding="utf-8"))
    records[0]["shift_angle_observations"] = [{
        "timestamp": "2026-10-10T00:00:00.001000+00:00",
        "tack_code": 1, "setting_origin_code": 255,
        "true_heading_degrees": 90.0, "average_sog_knots": 5.0,
    }]
    activities.path.write_text(json.dumps(records), encoding="utf-8")

    ingestion_id = history.find_provider_message("ovh", "vkx-empty")["id"]
    updated = reprocess_ingestion(ingestion_id, sailors, boats, activities, sessions, history)
    persisted = activities.get_by_id(first.activity.id)
    assert updated["status"] == "processed"
    assert persisted is not None and persisted.shift_angle_observations == []
    assert len(persisted.race_timer_events) == len(persisted.line_positions) == 2
    assert len(activities.all()) == len(sessions.all()) == 1


def test_disposition_is_preserved_without_affecting_provider_deduplication(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    email = _email(FIXTURE_PATH.read_bytes())
    first = process_provider_email("ovh", email, sailors, boats, activities, sessions, history)
    assert first is not None
    record = history.records()[0]
    discarded = history.set_disposition(record["id"], "discarded")

    assert discarded["status"] == "processed"
    assert discarded["activity_id"] == first.activity.id
    assert discarded["session_id"] == first.session_match.session.id
    assert history.set_disposition(record["id"], "discarded") == discarded
    assert process_provider_email("ovh", email, sailors, boats, activities, sessions, history) is None
    restored = history.set_disposition(record["id"], "active")
    assert restored["disposition"] == "active"


def test_active_sailor_ingestion_creates_stable_session_capability(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    sailor = sailors.get_by_id(SAILOR_ID)
    assert sailor is not None
    sailors.replace(replace(sailor, consent_status=ConsentStatus.ACTIVE))

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    persisted = sessions.get_by_id(result.session_match.session.id)
    assert persisted is not None
    assert persisted.capability_token is not None
    assert result.session_match.session.capability_token == persisted.capability_token
    assert len(history.records()) == 1


def test_historical_gmail_message_id_does_not_collide_with_ovh(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    email = _email(FIXTURE_PATH.read_bytes())

    historical_gmail_result = process_provider_email(
        "gmail", email, sailors, boats, activities, sessions, history
    )
    ovh_result = process_provider_email(
        "ovh", email, sailors, boats, activities, sessions, history
    )

    assert historical_gmail_result is not None
    assert ovh_result is not None
    assert ovh_result.activity_created is False
    assert ovh_result.activity.id == historical_gmail_result.activity.id
    assert len(history.records()) == 2


def test_different_provider_messages_with_identical_attachment_reuse_activity(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    attachment_bytes = FIXTURE_PATH.read_bytes()

    first = process_provider_email(
        "ovh",
        _email(attachment_bytes, provider_message_id="456:1"),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )
    second = process_provider_email(
        "ovh",
        _email(attachment_bytes, provider_message_id="456:2"),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert first is not None
    assert second is not None
    assert first.activity_created is True
    assert second.activity_created is False
    assert first.activity.id == second.activity.id
    assert first.activity.sailor_id == SAILOR_ID
    assert first.activity.boat_id == BOAT_ID
    assert first.activity.attachment_sha256 == second.activity.attachment_sha256
    assert len(activities.all()) == 1

    records = history.records()
    assert [record["provider"] for record in records] == ["ovh", "ovh"]
    assert [record["provider_message_id"] for record in records] == [
        "456:1",
        "456:2",
    ]
    assert [record["activity_id"] for record in records] == [
        first.activity.id,
        first.activity.id,
    ]


def test_csv_ingestion_archives_exact_original_and_reuses_by_raw_sha(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    csv_bytes = gzip.decompress(FIXTURE_PATH.read_bytes())
    csv_filename = "vakaros-demo.csv"

    first = process_provider_email(
        "ovh",
        _email(
            csv_bytes,
            provider_message_id="456:1",
            filename=csv_filename,
        ),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )
    second = process_provider_email(
        "ovh",
        _email(
            csv_bytes,
            provider_message_id="456:2",
            filename=csv_filename,
        ),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert first is not None
    assert second is not None
    assert first.activity_created is True
    assert second.activity_created is False
    assert second.activity.id == first.activity.id
    assert first.activity.original_filename == csv_filename
    assert first.activity.sample_count == 3613
    assert first.session_match.session.id == second.session_match.session.id
    archived_original = (
        activities.path.parent
        / "originals"
        / first.activity.id
        / csv_filename
    )
    assert archived_original.read_bytes() == csv_bytes
    assert len(history.records()) == 2
    assert {
        record["activity_id"] for record in history.records()
    } == {first.activity.id}


def test_equivalent_csv_and_csv_gz_keep_raw_attachment_deduplication(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    compressed_bytes = FIXTURE_PATH.read_bytes()
    csv_bytes = gzip.decompress(compressed_bytes)

    compressed = process_provider_email(
        "ovh",
        _email(compressed_bytes, provider_message_id="456:1"),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )
    uncompressed = process_provider_email(
        "ovh",
        _email(
            csv_bytes,
            provider_message_id="456:2",
            filename="vakaros-demo.csv",
        ),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert compressed is not None
    assert uncompressed is not None
    assert compressed.activity_created is True
    assert uncompressed.activity_created is True
    assert compressed.activity.id != uncompressed.activity.id
    assert (
        compressed.activity.attachment_sha256
        != uncompressed.activity.attachment_sha256
    )
    assert len(activities.all()) == 2
    assert len(history.records()) == 2


def test_processed_history_stores_provider_and_activity_id(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )
    record = history.records()[0]

    assert result is not None
    assert record["provider"] == "ovh"
    assert record["provider_message_id"] == "456:1"
    assert record["activity_id"] == result.activity.id
    assert record["status"] == "processed"
    assert record["last_attempt_at"].endswith("+00:00")
    assert record["attempts"] == 1
    assert record["session_id"] == result.session_match.session.id
    assert record["last_error"] is None
    assert record["attachment_sha256"] == result.activity.attachment_sha256
    assert (activities.path.parent / record["original_file"]).read_bytes() == FIXTURE_PATH.read_bytes()


def test_unknown_sailor_is_created_and_full_flow_continues(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes(), " UNKNOWN@EXAMPLE.COM "),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.sailor_created is True
    assert result.sailor.email == "unknown@example.com"
    assert result.sailor.consent_status == ConsentStatus.PENDING
    assert result.activity.sailor_id == result.sailor.id
    assert result.activity.boat_id is None
    assert result.session_match.status == "created"
    assert result.activity.id in result.session_match.session.activity_ids
    assert history.is_processed("ovh", "456:1")


def test_revoked_sailor_reenters_pending_and_ingestion_still_matches_session(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    records = [{**SAILORS[0], "consent_status": "REVOKED"}]
    sailors.path.write_text(
        json.dumps(records, indent=2) + "\n",
        encoding="utf-8",
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.sailor.consent_status == ConsentStatus.PENDING
    assert result.sailor.consent_request_sent_at is None
    assert result.activity.sailor_id == SAILOR_ID
    assert result.session_match.status == "created"
    assert result.activity.id in result.session_match.session.activity_ids
    consent_records = json.loads(
        sailors.path.with_name("consent_events.json").read_text(
            encoding="utf-8"
        )
    )
    assert consent_records[-1]["event_type"] == "consent_cycle_started"


def test_known_sailor_without_default_boat_creates_activity_with_unknown_boat(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    sailor_records = SAILORS.copy()
    sailor_records[0] = {**sailor_records[0], "default_boat_id": None}
    sailors.path.write_text(
        json.dumps(sailor_records, indent=2) + "\n",
        encoding="utf-8",
    )

    result = process_provider_email(
        "ovh",
        _email(FIXTURE_PATH.read_bytes()),
        sailors,
        boats,
        activities,
        sessions,
        history,
    )

    assert result is not None
    assert result.activity.boat_id is None


def test_missing_default_boat_fails_before_activity_creation(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )
    sailor_records = SAILORS.copy()
    sailor_records[0] = {
        **sailor_records[0],
        "default_boat_id": "49999999-9999-4999-8999-999999999999",
    }
    sailors.path.write_text(
        json.dumps(sailor_records, indent=2) + "\n",
        encoding="utf-8",
    )

    with pytest.raises(ValueError, match="missing default Boat"):
        process_provider_email(
            "ovh",
            _email(FIXTURE_PATH.read_bytes()),
            sailors,
            boats,
            activities,
            sessions,
            history,
        )

    assert activities.all() == []
    assert history.records()[0]["status"] == "failed"


def test_ingestion_is_recorded_only_after_complete_flow_succeeds(
    temporary_json_file: Callable[[str, object], Path],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    def fail_session_matching(*args, **kwargs):
        raise RuntimeError("session persistence failed")

    monkeypatch.setattr(
        "app.services.ingestion_processing.match_activity_to_session",
        fail_session_matching,
    )

    with pytest.raises(RuntimeError, match="session persistence failed"):
        process_provider_email(
            "ovh",
            _email(FIXTURE_PATH.read_bytes(), "new@example.com"),
            sailors,
            boats,
            activities,
            sessions,
            history,
        )

    assert sailors.find_by_email("new@example.com") is not None
    assert history.records()[0]["status"] == "failed"
    assert history.records()[0]["last_error"] == "Unexpected ingestion processing error"


def test_failed_attachment_is_not_processed(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(
        temporary_json_file
    )

    with pytest.raises(ValueError):
        process_provider_email(
            "ovh",
            _email(b"not a gzip file"),
            sailors,
            boats,
            activities,
            sessions,
            history,
        )

    record = history.records()[0]
    assert record["status"] == "failed"
    assert record["attempts"] == 1
    assert record["last_error"]
    assert (activities.path.parent / record["original_file"]).read_bytes() == b"not a gzip file"
    assert activities.all() == []
    assert sessions.all() == []


def test_empty_csv_timestamp_rejects_before_sailor_and_activity_then_valid_ingestion_succeeds(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    sender = "new@example.com"
    header = b"timestamp,latitude,longitude,sog_kts,cog,hdg_true,heel,trim\n"
    invalid = header + (
        b"2031-06-10T10:00:00Z,38.1,-0.2,5.2,359,1,-8,2\n"
        b",38.2,-0.3,5.2,359,1,-8,2\n"
    )
    previous_activities = activities.path.read_bytes()

    with pytest.raises(ValueError, match="not a valid Vakaros CSV file"):
        process_provider_email(
            "ovh", _email(invalid, sender, "456:invalid", "track.csv"),
            sailors, boats, activities, sessions, history,
        )

    rejected = history.records()[0]
    assert rejected["status"] == "failed"
    assert rejected["technical_notice_reason"] == "invalid_track"
    assert rejected["technical_notice_feedback"] == {"category": "vakaros_gps"}
    assert sailors.find_by_email(sender) is None
    assert activities.path.read_bytes() == previous_activities
    assert activities.all() == []
    assert sessions.all() == []

    valid = process_provider_email(
        "ovh", _email(FIXTURE_PATH.read_bytes(), sender, "456:valid"),
        sailors, boats, activities, sessions, history,
    )
    assert valid is not None
    assert valid.sailor_created is True
    assert valid.activity_created is True
    assert sailors.find_by_email(sender) is not None
    assert len(activities.all()) == 1
    assert history.records()[0]["technical_notice_feedback"] == {"category": "vakaros_gps"}


def test_historical_gmail_record_reprocesses_from_preserved_original(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    first = process_provider_email("gmail", _email(FIXTURE_PATH.read_bytes()), sailors, boats, activities, sessions, history)
    assert first is not None
    record = history.records()[0]
    assert record["provider"] == "gmail"

    corrected = activities.update_context_for_sailor(
        first.sailor.id, first.activity.id, boat_id=None, device_label="Watch",
    )
    assert corrected is not None

    updated = reprocess_ingestion(record["id"], sailors, boats, activities, sessions, history)

    assert updated["status"] == "processed"
    assert updated["attempts"] == 2
    assert updated["activity_id"] == first.activity.id
    assert updated["session_id"] == first.session_match.session.id
    assert len(activities.all()) == 1
    assert len(sessions.all()) == 1
    persisted = activities.get_by_id(first.activity.id)
    assert persisted.boat_id is None and persisted.device_label == "Watch"


def test_historical_gmail_failed_record_reprocesses_without_provider_access(
    temporary_json_file: Callable[[str, object], Path],
) -> None:
    sailors, boats, activities, sessions, history = _repositories(temporary_json_file)
    with pytest.raises(ValueError):
        process_provider_email("gmail", _email(b"bad gzip"), sailors, boats, activities, sessions, history)
    record = history.records()[0]
    assert record["provider"] == "gmail"

    repeated = reprocess_ingestion(record["id"], sailors, boats, activities, sessions, history)
    assert repeated["status"] == "failed"
    assert repeated["attempts"] == 2
    original = activities.path.parent / repeated["original_file"]
    original.write_bytes(b"tampered")
    mismatched = reprocess_ingestion(record["id"], sailors, boats, activities, sessions, history)
    assert mismatched["status"] == "failed"
    assert mismatched["attempts"] == 3
    assert "SHA-256 mismatch" in mismatched["last_error"]
    original.unlink()
    missing = reprocess_ingestion(record["id"], sailors, boats, activities, sessions, history)
    assert missing["status"] == "failed"
    assert missing["attempts"] == 4
    assert "unavailable" in missing["last_error"]
