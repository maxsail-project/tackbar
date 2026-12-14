import gzip
from io import BytesIO
import math
import struct
import zipfile
import zlib
from datetime import datetime, timedelta, timezone

import pytest

from app.normalization.track_normalizer import normalize_track
from app.parsers.vakaros_vkx import (
    METRES_PER_SECOND_TO_KNOTS,
    ROW_PAYLOAD_SIZES,
    VKXParseError,
    parse_vakaros_vkx,
)


def _zip_vkx(data: bytes, name: str = "Atlas.vkx", *, compression: int = zipfile.ZIP_DEFLATED) -> bytes:
    output = BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        archive.writestr(name, data, compress_type=compression)
    return output.getvalue()


def _row(key: int, payload: bytes | None = None) -> bytes:
    if payload is None:
        payload = bytes(ROW_PAYLOAD_SIZES[key])
    return bytes([key]) + payload


def _header(revision: int = 0x05) -> bytes:
    return _row(0xFF, bytes([revision]) + bytes(6))


def _position(
    *,
    timestamp_ms: int = 1_938_854_096_789,
    latitude_raw: int = 381_234_567,
    longitude_raw: int = -2_345_678,
    sog: float = 5.0,
    cog: float = math.pi / 2,
    altitude: float = 123.4,
    quat_w: float = 0.5,
    quat_x: float = 0.1,
    quat_y: float = -0.2,
    quat_z: float = 0.8,
) -> bytes:
    return _row(
        0x02,
        struct.pack(
            "<Qii7f",
            timestamp_ms,
            latitude_raw,
            longitude_raw,
            sog,
            cog,
            altitude,
            quat_w,
            quat_x,
            quat_y,
            quat_z,
        ),
    )


def _device_configuration(body_fixed: bool) -> bytes:
    configuration = 1 if body_fixed else 0
    return _row(0x08, struct.pack("<QIB", 0, configuration, 10))


def _timer(timestamp_ms: int, event_type: int, value: int) -> bytes:
    return _row(0x04, struct.pack("<QBi", timestamp_ms, event_type, value))


def _line(timestamp_ms: int, endpoint_type: int, latitude: float, longitude: float) -> bytes:
    return _row(0x05, struct.pack("<QBff", timestamp_ms, endpoint_type, latitude, longitude))


def _shift_angle(
    timestamp_ms: int,
    tack_code: int,
    setting_origin_code: int,
    true_heading_degrees: float,
    average_sog_knots: float,
) -> bytes:
    return _row(
        0x06,
        struct.pack(
            "<QBBff",
            timestamp_ms,
            tack_code,
            setting_origin_code,
            true_heading_degrees,
            average_sog_knots,
        ),
    )


def _quaternion_from_euler(
    *,
    roll: float = 0.0,
    pitch: float = 0.0,
    yaw: float = 0.0,
) -> tuple[float, float, float, float]:
    roll_radians = math.radians(roll)
    pitch_radians = math.radians(pitch)
    yaw_radians = math.radians(yaw)
    cr = math.cos(roll_radians / 2)
    sr = math.sin(roll_radians / 2)
    cp = math.cos(pitch_radians / 2)
    sp = math.sin(pitch_radians / 2)
    cy = math.cos(yaw_radians / 2)
    sy = math.sin(yaw_radians / 2)
    return (
        cr * cp * cy + sr * sp * sy,
        sr * cp * cy - cr * sp * sy,
        cr * sp * cy + sr * cp * sy,
        cr * cp * sy - sr * sp * cy,
    )


def _vkx(*rows: bytes, revision: int = 0x05) -> bytes:
    return _header(revision) + b"".join(rows)


def test_valid_vkx_parses_canonical_activity_and_ignores_altitude() -> None:
    activity = parse_vakaros_vkx(
        _vkx(_position()),
        original_filename="Atlas 10-10-2026.vkx",
    )

    assert activity.source == "vakaros"
    assert activity.race_timer_events == []
    assert activity.line_positions == []
    assert activity.shift_angle_observations == []
    assert activity.original_filename == "Atlas 10-10-2026.vkx"
    assert activity.device_name == "Atlas"
    assert activity.start_time == datetime(
        2031, 6, 10, 10, 34, 56, 789000, tzinfo=timezone.utc
    )
    assert activity.end_time == activity.start_time
    assert activity.start_lat == pytest.approx(38.1234567)
    assert activity.start_lon == pytest.approx(-0.2345678)
    assert activity.center_lat == pytest.approx(38.1234567)
    assert activity.center_lon == pytest.approx(-0.2345678)
    assert activity.min_lat == activity.max_lat == activity.start_lat
    assert activity.min_lon == activity.max_lon == activity.start_lon
    assert activity.samples == [
        {
            "utc": activity.start_time,
            "lat": pytest.approx(38.1234567),
            "lon": pytest.approx(-0.2345678),
            "cog": pytest.approx(90.0),
            "sog": pytest.approx(5.0 * METRES_PER_SECOND_TO_KNOTS),
            "hdg": None,
            "heel": None,
            "trim": None,
            "quat_w": pytest.approx(0.5),
            "quat_x": pytest.approx(0.1),
            "quat_y": pytest.approx(-0.2),
            "quat_z": pytest.approx(0.8),
        }
    ]
    assert "altitude" not in activity.samples[0]


@pytest.mark.parametrize(
    ("cog_radians", "expected_degrees"),
    [
        (-math.pi / 2, 270.0),
        (5 * math.pi, 180.0),
    ],
)
def test_cog_is_normalized_into_one_circle(
    cog_radians: float,
    expected_degrees: float,
) -> None:
    activity = parse_vakaros_vkx(
        _vkx(_position(cog=cog_radians)),
        original_filename="Atlas.vkx",
    )

    assert activity.samples[0]["cog"] == pytest.approx(expected_degrees)
    assert 0 <= activity.samples[0]["cog"] < 360


@pytest.mark.parametrize(
    ("orientation", "expected"),
    [
        ({}, {"hdg": 0.0, "heel": 0.0, "trim": 0.0}),
        ({"yaw": 90.0}, {"hdg": 90.0, "heel": 0.0, "trim": 0.0}),
        ({"yaw": -10.0}, {"hdg": 350.0, "heel": 0.0, "trim": 0.0}),
        ({"roll": 30.0}, {"hdg": 0.0, "heel": 30.0, "trim": 0.0}),
        ({"pitch": -20.0}, {"hdg": 0.0, "heel": 0.0, "trim": -20.0}),
        (
            {"roll": 20.0, "pitch": -15.0, "yaw": 275.0},
            {"hdg": 275.0, "heel": 20.0, "trim": -15.0},
        ),
    ],
)
def test_body_fixed_quaternion_derives_canonical_orientation(
    orientation: dict[str, float],
    expected: dict[str, float],
) -> None:
    quat_w, quat_x, quat_y, quat_z = _quaternion_from_euler(**orientation)

    activity = parse_vakaros_vkx(
        _vkx(
            _device_configuration(True),
            _position(
                quat_w=quat_w,
                quat_x=quat_x,
                quat_y=quat_y,
                quat_z=quat_z,
            ),
        ),
        original_filename="Atlas.vkx",
    )

    sample = activity.samples[0]
    assert sample["hdg"] == pytest.approx(expected["hdg"], abs=1e-5)
    assert sample["heel"] == pytest.approx(expected["heel"], abs=1e-5)
    assert sample["trim"] == pytest.approx(expected["trim"], abs=1e-5)
    assert 0 <= sample["hdg"] < 360


def test_body_orientation_normalizes_copy_and_preserves_raw_quaternion() -> None:
    unit_quaternion = _quaternion_from_euler(yaw=120.0)
    raw_quaternion = tuple(value * 1.1 for value in unit_quaternion)

    activity = parse_vakaros_vkx(
        _vkx(
            _position(
                quat_w=raw_quaternion[0],
                quat_x=raw_quaternion[1],
                quat_y=raw_quaternion[2],
                quat_z=raw_quaternion[3],
            ),
            _device_configuration(True),
        ),
        original_filename="Atlas.vkx",
    )

    sample = activity.samples[0]
    parsed_quaternion = tuple(
        sample[field]
        for field in ("quat_w", "quat_x", "quat_y", "quat_z")
    )
    assert parsed_quaternion == pytest.approx(raw_quaternion)
    assert math.hypot(*parsed_quaternion) == pytest.approx(1.1)
    assert sample["hdg"] == pytest.approx(120.0, abs=1e-5)


@pytest.mark.parametrize(
    ("configurations", "expected_hdg"),
    [
        ([], None),
        ([False], None),
        ([True, False], None),
        ([True, True], 45.0),
    ],
)
def test_file_level_body_frame_evidence_is_conservative(
    configurations: list[bool],
    expected_hdg: float | None,
) -> None:
    quat_w, quat_x, quat_y, quat_z = _quaternion_from_euler(yaw=45.0)
    rows = [
        *(_device_configuration(value) for value in configurations),
        _position(
            quat_w=quat_w,
            quat_x=quat_x,
            quat_y=quat_y,
            quat_z=quat_z,
        ),
    ]

    sample = parse_vakaros_vkx(
        _vkx(*rows),
        original_filename="Atlas.vkx",
    ).samples[0]

    if expected_hdg is None:
        assert sample["hdg"] is None
        assert sample["heel"] is None
        assert sample["trim"] is None
    else:
        assert sample["hdg"] == pytest.approx(expected_hdg, abs=1e-5)
        assert sample["heel"] == pytest.approx(0.0, abs=1e-5)
        assert sample["trim"] == pytest.approx(0.0, abs=1e-5)
    assert sample["quat_w"] == pytest.approx(quat_w)
    assert sample["quat_z"] == pytest.approx(quat_z)


def test_body_frame_configuration_order_does_not_change_orientation() -> None:
    quaternion = _quaternion_from_euler(roll=-12.0, pitch=8.0, yaw=315.0)
    position = _position(
        quat_w=quaternion[0],
        quat_x=quaternion[1],
        quat_y=quaternion[2],
        quat_z=quaternion[3],
    )

    before = parse_vakaros_vkx(
        _vkx(_device_configuration(True), position),
        original_filename="Atlas.vkx",
    )
    after = parse_vakaros_vkx(
        _vkx(position, _device_configuration(True)),
        original_filename="Atlas.vkx",
    )

    assert before.samples == after.samples


def test_body_fixed_effectively_zero_norm_quaternion_is_rejected() -> None:
    with pytest.raises(VKXParseError, match="zero-norm quaternion"):
        parse_vakaros_vkx(
            _vkx(
                _device_configuration(True),
                _position(
                    quat_w=1e-15,
                    quat_x=0.0,
                    quat_y=0.0,
                    quat_z=0.0,
                ),
            ),
            original_filename="Atlas.vkx",
        )


def test_navigation_rows_are_sorted_and_drive_activity_metadata() -> None:
    later = _position(
        timestamp_ms=1_939_018_898_000,
        latitude_raw=383_000_000,
        longitude_raw=-3_000_000,
    )
    earlier = _position(
        timestamp_ms=1_939_018_896_000,
        latitude_raw=381_000_000,
        longitude_raw=-1_000_000,
    )

    activity = parse_vakaros_vkx(
        _vkx(later, earlier),
        original_filename="Atlas.vkx",
    )

    assert [sample["utc"] for sample in activity.samples] == sorted(
        sample["utc"] for sample in activity.samples
    )
    assert activity.start_time == activity.samples[0]["utc"]
    assert activity.end_time == activity.samples[1]["utc"]
    assert activity.start_lat == pytest.approx(38.1)
    assert activity.end_lat == pytest.approx(38.3)
    assert activity.center_lat == pytest.approx(38.2)
    assert activity.min_lon == pytest.approx(-0.3)
    assert activity.max_lon == pytest.approx(-0.1)


@pytest.mark.parametrize("compressed", [False, True])
def test_vkx_keeps_first_navigation_row_per_utc_without_dropping_auxiliary_rows(
    compressed: bool,
) -> None:
    base = 1_939_018_896_000
    content = _vkx(
        _position(timestamp_ms=base + 2_000, latitude_raw=383_000_000),
        _position(timestamp_ms=base, latitude_raw=381_000_000, cog=math.radians(359)),
        _timer(base, 1, 4),
        _position(timestamp_ms=base, latitude_raw=390_000_000, cog=math.pi),
        _timer(base, 2, 5),
        _position(timestamp_ms=base + 1_000, latitude_raw=382_000_000),
    )
    activity = parse_vakaros_vkx(
        gzip.compress(content) if compressed else content,
        original_filename="Atlas.vkx.gz" if compressed else "Atlas.vkx",
    )

    assert len(activity.samples) == 3
    assert [sample["lat"] for sample in activity.samples] == pytest.approx([38.1, 38.2, 38.3])
    assert activity.samples[0]["cog"] == pytest.approx(359)
    assert activity.start_lat == pytest.approx(38.1)
    assert activity.center_lat == pytest.approx(38.2)
    assert activity.max_lat == pytest.approx(38.3)
    assert [event.event_type for event in activity.race_timer_events] == [1, 2]
    normalized = normalize_track("activity", activity.samples)
    assert normalized["utc"].is_unique
    assert normalized["dist"].iloc[1] < 20_000


def test_documented_rows_do_not_change_navigation_sample_schema() -> None:
    documented_rows = [
        _row(key)
        for key in ROW_PAYLOAD_SIZES
        if key not in (0xFF, 0x02)
    ]

    activity = parse_vakaros_vkx(
        _vkx(*documented_rows, _position()),
        original_filename="Atlas.vkx",
    )

    assert len(activity.samples) == 1
    assert set(activity.samples[0]) == {
        "utc",
        "lat",
        "lon",
        "cog",
        "sog",
        "hdg",
        "heel",
        "trim",
        "quat_w",
        "quat_x",
        "quat_y",
        "quat_z",
    }


def test_auxiliary_rows_preserve_codes_signed_values_precision_and_source_order() -> None:
    base = 1_938_854_096_789
    activity = parse_vakaros_vkx(_vkx(
        _timer(base + 5, 0, -60),
        _line(base + 4, 0, 38.125, -0.25),
        _position(),
        _timer(base + 3, 1, 120),
        _timer(base + 2, 2, -3),
        _line(base + 1, 1, 38.25, -0.5),
        _timer(base + 1, 3, 0),
        _timer(base, 4, 17),
        _timer(base, 4, 17),
        _timer(base, 255, -1),
        _line(base, 255, 38.5, -0.75),
        _line(base + 4, 0, 38.125, -0.25),
    ), original_filename="Atlas.vkx")
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)

    assert [event.event_type for event in activity.race_timer_events] == [0, 1, 2, 3, 4, 4, 255]
    assert [event.timer_value_seconds for event in activity.race_timer_events] == [-60, 120, -3, 0, 17, 17, -1]
    assert [event.timestamp for event in activity.race_timer_events] == [
        epoch + timedelta(milliseconds=ms)
        for ms in (base + 5, base + 3, base + 2, base + 1, base, base, base)
    ]
    assert [position.endpoint_type for position in activity.line_positions] == [0, 1, 255, 0]
    assert [(position.latitude, position.longitude) for position in activity.line_positions] == [
        (38.125, -0.25), (38.25, -0.5), (38.5, -0.75), (38.125, -0.25),
    ]
    assert [position.timestamp.microsecond for position in activity.line_positions] == [
        793000, 790000, 789000, 793000,
    ]
    assert len(activity.samples) == 1


def test_shift_angle_rows_preserve_codes_units_precision_repeats_and_source_order() -> None:
    base = 1_938_854_096_789
    activity = parse_vakaros_vkx(
        _vkx(
            _shift_angle(base + 5, 0, 0, 359.5, 7.25),
            _position(),
            _shift_angle(base + 3, 1, 1, 1.25, 8.5),
            _shift_angle(base + 3, 1, 1, 1.25, 8.5),
            _shift_angle(base, 255, 254, 360.0, 0.0),
        ),
        original_filename="Atlas.vkx",
    )
    observations = activity.shift_angle_observations
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)

    assert [observation.timestamp for observation in observations] == [
        epoch + timedelta(milliseconds=ms) for ms in (base + 5, base + 3, base + 3, base)
    ]
    assert [observation.tack_code for observation in observations] == [0, 1, 1, 255]
    assert [observation.setting_origin_code for observation in observations] == [0, 1, 1, 254]
    assert [observation.true_heading_degrees for observation in observations] == [
        359.5, 1.25, 1.25, 360.0,
    ]
    assert [observation.average_sog_knots for observation in observations] == [
        7.25, 8.5, 8.5, 0.0,
    ]
    assert observations[1] == observations[2]
    assert len(activity.samples) == 1


@pytest.mark.parametrize(
    ("row", "error"),
    [
        (_shift_angle(2**64 - 1, 0, 0, 10.0, 5.0), "Shift Angle timestamp"),
        (_shift_angle(1_938_854_096_789, 0, 0, float("nan"), 5.0), "Shift Angle true heading"),
        (_shift_angle(1_938_854_096_789, 0, 0, float("inf"), 5.0), "Shift Angle true heading"),
        (_shift_angle(1_938_854_096_789, 0, 0, -0.1, 5.0), "Shift Angle true heading"),
        (_shift_angle(1_938_854_096_789, 0, 0, 360.1, 5.0), "Shift Angle true heading"),
        (_shift_angle(1_938_854_096_789, 0, 0, 10.0, float("nan")), "Shift Angle average SOG"),
        (_shift_angle(1_938_854_096_789, 0, 0, 10.0, float("-inf")), "Shift Angle average SOG"),
        (_shift_angle(1_938_854_096_789, 0, 0, 10.0, -0.1), "Shift Angle average SOG"),
    ],
)
def test_invalid_shift_angle_row_rejects_whole_file(row: bytes, error: str) -> None:
    with pytest.raises(VKXParseError, match=error):
        parse_vakaros_vkx(
            _vkx(
                _shift_angle(1_938_854_096_789, 1, 250, 10.0, 5.0),
                _position(),
                row,
            ),
            original_filename="Atlas.vkx",
        )


def test_file_without_shift_angle_rows_has_empty_observations() -> None:
    activity = parse_vakaros_vkx(
        _vkx(
            _timer(1_938_854_096_789, 0, -10),
            _line(1_938_854_096_789, 0, 38.25, -0.5),
            _position(),
        ),
        original_filename="Atlas.vkx",
    )

    assert activity.shift_angle_observations == []
    assert len(activity.race_timer_events) == 1
    assert len(activity.line_positions) == 1


@pytest.mark.parametrize("invalid_line", [
    _line(1_938_854_096_789, 0, float("nan"), 0),
    _line(1_938_854_096_789, 1, 0, float("inf")),
    _line(1_938_854_096_789, 0, 90.1, 0),
    _line(1_938_854_096_789, 1, 0, -180.1),
    _line(2**64 - 1, 0, 0, 0),
])
def test_invalid_complete_auxiliary_rows_are_skipped_with_aggregate_diagnostics(
    invalid_line: bytes, caplog: pytest.LogCaptureFixture,
) -> None:
    activity = parse_vakaros_vkx(_vkx(
        _timer(2**64 - 1, 3, 0), invalid_line,
        _timer(1_938_854_096_789, 3, 0),
        _line(1_938_854_096_789, 0, 0, 0),
        _position(),
    ), original_filename="Atlas.vkx")

    assert len(activity.samples) == len(activity.race_timer_events) == len(activity.line_positions) == 1
    assert "race_timer=1 line_position=1" in caplog.text
    assert "Atlas.vkx" not in caplog.text


@pytest.mark.parametrize("row", [
    bytes([0x04]) + bytes(12),
    bytes([0x05]) + bytes(16),
    bytes([0x06]) + bytes(17),
])
def test_truncated_auxiliary_rows_reject_entire_file(row: bytes) -> None:
    with pytest.raises(VKXParseError, match="truncated"):
        parse_vakaros_vkx(_vkx(_position(), row), original_filename="Atlas.vkx")


def test_unknown_row_key_is_rejected_without_scanning_forward() -> None:
    data = _header() + bytes([0x99, 0x02]) + _position()

    with pytest.raises(VKXParseError, match="unknown row key 0x99"):
        parse_vakaros_vkx(data, original_filename="Atlas.vkx")


@pytest.mark.parametrize(
    "row",
    [
        bytes([0x02]) + bytes(43),
        bytes([0x03]) + bytes(19),
    ],
)
def test_truncated_known_row_is_rejected(row: bytes) -> None:
    with pytest.raises(VKXParseError, match="truncated"):
        parse_vakaros_vkx(_header() + row, original_filename="Atlas.vkx")


def test_unsupported_revision_is_rejected() -> None:
    with pytest.raises(VKXParseError, match="Unsupported.*revision 0x04"):
        parse_vakaros_vkx(
            _vkx(_position(), revision=0x04),
            original_filename="Atlas.vkx",
        )


def test_file_without_navigation_rows_is_rejected() -> None:
    with pytest.raises(VKXParseError, match="no navigation samples"):
        parse_vakaros_vkx(
            _vkx(_row(0x03)),
            original_filename="Atlas.vkx",
        )


@pytest.mark.parametrize(
    ("overrides", "error"),
    [
        ({"latitude_raw": 910_000_000}, "latitude"),
        ({"longitude_raw": -1_810_000_000}, "longitude"),
        ({"sog": float("nan")}, "SOG"),
        ({"cog": float("inf")}, "COG"),
        ({"quat_w": float("nan")}, "quat_w"),
        ({"quat_x": float("inf")}, "quat_x"),
        ({"quat_y": float("-inf")}, "quat_y"),
        ({"quat_z": float("nan")}, "quat_z"),
    ],
)
def test_invalid_navigation_telemetry_is_rejected(
    overrides: dict[str, object],
    error: str,
) -> None:
    with pytest.raises(VKXParseError, match=error):
        parse_vakaros_vkx(
            _vkx(_position(**overrides)),
            original_filename="Atlas.vkx",
        )


@pytest.mark.parametrize(
    "filename",
    ["Atlas.vkx", "Atlas.VKX", "Atlas.vkx.gz", "Atlas.VKX.GZ", "Atlas.vkx.zip", "Atlas.VKX.ZIP"],
)
def test_vkx_and_gzip_suffixes_parse_equivalently(filename: str) -> None:
    raw = _vkx(
        _timer(1_938_854_096_789, 3, 0),
        _line(1_938_854_096_789, 0, 38.25, -0.5),
        _shift_angle(1_938_854_096_789, 255, 254, 359.5, 7.25),
        _position(),
    )
    source = (_zip_vkx(raw) if filename.lower().endswith(".zip") else
              gzip.compress(raw) if filename.lower().endswith(".gz") else raw)

    activity = parse_vakaros_vkx(source, original_filename=filename)

    plain = parse_vakaros_vkx(
        raw,
        original_filename="Atlas.vkx",
    )
    assert activity.samples == plain.samples
    assert activity.race_timer_events == plain.race_timer_events
    assert activity.line_positions == plain.line_positions
    assert activity.shift_angle_observations == plain.shift_angle_observations
    assert activity.device_name == plain.device_name


@pytest.mark.parametrize("name", ["../Atlas.vkx", "folder/Atlas.vkx", "Atlas.vkx.gz", "Atlas.zip", "C:Atlas.vkx"])
def test_vkx_zip_rejects_unsafe_or_unsupported_member(name: str) -> None:
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(_zip_vkx(_vkx(_position()), name), original_filename="Atlas.vkx.zip")


def test_vkx_zip_rejects_multiple_members_and_corruption() -> None:
    output = BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        archive.writestr("Atlas.vkx", _vkx(_position()))
        archive.writestr("other.vkx", _vkx(_position()))
    for data in (output.getvalue(), b"not zip", _zip_vkx(_vkx(_position()))[:-16]):
        with pytest.raises(VKXParseError, match="not a valid archive"):
            parse_vakaros_vkx(data, original_filename="Atlas.vkx.zip")


def test_vkx_zip_rejects_stored_member() -> None:
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(_zip_vkx(_vkx(_position()), compression=zipfile.ZIP_STORED), original_filename="Atlas.vkx.zip")


def test_vkx_zip_rejects_symlink_and_corrupt_member() -> None:
    raw = _vkx(_position())
    output = BytesIO()
    member = zipfile.ZipInfo("Atlas.vkx")
    member.external_attr = 0o120777 << 16
    member.compress_type = zipfile.ZIP_DEFLATED
    with zipfile.ZipFile(output, "w") as archive:
        archive.writestr(member, raw)
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(output.getvalue(), original_filename="Atlas.vkx.zip")

    corrupt = bytearray(_zip_vkx(raw))
    offset = 30 + len("Atlas.vkx")
    corrupt[offset] ^= 0x40
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(bytes(corrupt), original_filename="Atlas.vkx.zip")


def test_vkx_zip_rejects_encrypted_flag() -> None:
    archive = bytearray(_zip_vkx(_vkx(_position())))
    central = archive.index(b"PK\x01\x02")
    archive[6] |= 1
    archive[central + 8] |= 1
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(bytes(archive), original_filename="Atlas.vkx.zip")


@pytest.mark.parametrize("local_offset,value", [
    (6, 1),  # Local header alone claims encryption.
    (8, zipfile.ZIP_STORED),  # Local method disagrees with central DEFLATE.
])
def test_vkx_zip_rejects_local_central_header_mismatch(local_offset: int, value: int) -> None:
    archive = bytearray(_zip_vkx(_vkx(_position())))
    struct.pack_into("<H", archive, local_offset, value)
    with pytest.raises(VKXParseError, match="not a valid archive"):
        parse_vakaros_vkx(bytes(archive), original_filename="Atlas.vkx.zip")


def test_vkx_zip_enforces_actual_expansion_and_received_limits(monkeypatch) -> None:
    from app.parsers import size_limits

    raw = _vkx(_position())
    monkeypatch.setattr(size_limits, "MAX_EXPANDED_BYTES", len(raw))
    assert size_limits.decompress_vakaros_vkx_zip(_zip_vkx(raw)) == raw
    with pytest.raises(size_limits.ExpandedTrackTooLarge):
        size_limits.decompress_vakaros_vkx_zip(_zip_vkx(raw + b"x"))
    compressed = _zip_vkx(raw)
    monkeypatch.setattr(size_limits, "MAX_ATTACHMENT_BYTES", len(compressed))
    assert size_limits.decompress_vakaros_vkx_zip(compressed) == raw
    with pytest.raises(size_limits.TrackAttachmentTooLarge):
        size_limits.decompress_vakaros_vkx_zip(compressed + b"x")


def test_vkx_zip_rejects_output_hidden_after_declared_size(monkeypatch) -> None:
    from app.parsers import size_limits

    prefix = _vkx(_position())
    actual = prefix + b"x" * 100_000
    archive = bytearray(_zip_vkx(actual))
    central = archive.index(b"PK\x01\x02")
    prefix_crc = zlib.crc32(prefix)
    # Both headers claim the valid VKX prefix, though DEFLATE contains more output.
    struct.pack_into("<I", archive, 14, prefix_crc)
    struct.pack_into("<I", archive, 22, len(prefix))
    struct.pack_into("<I", archive, central + 16, prefix_crc)
    struct.pack_into("<I", archive, central + 24, len(prefix))
    monkeypatch.setattr(size_limits, "MAX_EXPANDED_BYTES", len(prefix))

    with pytest.raises(size_limits.ExpandedTrackTooLarge):
        size_limits.decompress_vakaros_vkx_zip(bytes(archive))
    monkeypatch.setattr(size_limits, "MAX_EXPANDED_BYTES", len(actual))
    with pytest.raises(size_limits.InvalidTrackZip):
        size_limits.decompress_vakaros_vkx_zip(bytes(archive))


def test_corrupt_gzip_is_rejected_cleanly() -> None:
    with pytest.raises(VKXParseError, match="not valid gzip"):
        parse_vakaros_vkx(
            b"not gzip",
            original_filename="Atlas.vkx.gz",
        )
