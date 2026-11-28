from dataclasses import asdict

from app.api_models import (
    ActivityManeuverAnalyticsResponse,
    ActivityTrackResponse,
    ManeuverResponse,
    HistoricalConditionsResponse,
    SharedSessionDetailResponse,
    SharedActivityContextResponse,
    SharedSailorContextResponse,
    SharedSessionRaceTimerEventsResponse,
    SharedActivityRaceTimerEventsResponse,
    SharedRaceTimerEventResponse,
    SharedLinePositionResponse,
    SharedSessionCoursesResponse,
)
from app.models import Session
from app.services.activity_track_reader import ActivityTrackReader
from app.services.maneuver_analytics import get_or_generate_maneuver_analytics
from app.services.session_capabilities import SessionCapabilityService
from app.services.session_courses import SessionCourseService
from app.services.session_reader import SessionReader
from app.storage.maneuver_analytics_storage import ManeuverAnalyticsStorage
from app.storage.track_storage import TrackStorage


class ManeuverAnalyticsDataIntegrityError(Exception):
    pass


class SharedSessionReader:
    def __init__(
        self,
        capabilities: SessionCapabilityService,
        sessions: SessionReader,
        tracks: ActivityTrackReader,
        track_storage: TrackStorage,
        analytics_storage: ManeuverAnalyticsStorage,
        courses: SessionCourseService | None = None,
    ) -> None:
        self.capabilities = capabilities
        self.courses = courses
        self.sessions = sessions
        self.tracks = tracks
        self.track_storage = track_storage
        self.analytics_storage = analytics_storage

    def get_session(self, token: str) -> SharedSessionDetailResponse | None:
        resolved = self.capabilities.resolve(token)
        if resolved is None:
            return None
        return self.get_session_for_resolved(resolved)

    def get_session_for_resolved(
        self,
        resolved: Session,
    ) -> SharedSessionDetailResponse | None:
        detail = self.sessions.get_session(resolved.id)
        if detail is None:
            return None
        return SharedSessionDetailResponse(
            start_time=detail.start_time,
            end_time=detail.end_time,
            sailor_count=len({activity.sailor.id for activity in detail.activities}),
            activities=[
                SharedActivityContextResponse(
                    **activity.model_dump(exclude={"sailor", "source", "original_filename", "boat"}),
                    boat=(activity.boat.model_dump(exclude={"id"}) if activity.boat else None),
                    sailor=SharedSailorContextResponse(
                        name=activity.sailor.name,
                        display_label=activity.sailor.email.partition("@")[0] + "@",
                    ),
                )
                for activity in detail.activities
            ],
            location_label=resolved.location_label,
            location_country=resolved.location_country,
            historical_conditions=(
                HistoricalConditionsResponse.model_validate({
                    "weather_source": (
                        {"provider": resolved.historical_conditions.weather_source.provider}
                        if resolved.historical_conditions.weather_source is not None
                        else None
                    ),
                    "marine_source": (
                        {"provider": resolved.historical_conditions.marine_source.provider}
                        if resolved.historical_conditions.marine_source is not None
                        else None
                    ),
                    "hourly": [
                        asdict(sample)
                        for sample in resolved.historical_conditions.hourly
                    ],
                })
                if resolved.historical_conditions is not None else None
            ),
            session_access_expires_at=resolved.expires_at,
        )

    def get_race_timer_events(
        self, token: str,
    ) -> SharedSessionRaceTimerEventsResponse | None:
        resolved = self.capabilities.resolve(token)
        if resolved is None:
            return None
        return self.get_race_timer_events_for_resolved(resolved)

    def get_race_timer_events_for_resolved(
        self, resolved: Session,
    ) -> SharedSessionRaceTimerEventsResponse | None:
        # Recheck current shared visibility before reading any timer collection.
        detail = self.sessions.get_session(resolved.id)
        if detail is None:
            return None
        activities_by_id = {
            activity.id: activity for activity in self.sessions.activities.all()
        }
        return SharedSessionRaceTimerEventsResponse(activities=[
            SharedActivityRaceTimerEventsResponse(
                activity_id=visible.id,
                race_timer_events=[
                    SharedRaceTimerEventResponse(
                        timestamp=event.timestamp,
                        event_type=event.event_type,
                    )
                    for event in activities_by_id[visible.id].race_timer_events
                    if event.event_type in (3, 4)
                ],
                line_positions=[
                    SharedLinePositionResponse(
                        timestamp=position.timestamp,
                        endpoint_type=position.endpoint_type,
                        latitude=position.latitude,
                        longitude=position.longitude,
                    )
                    for position in activities_by_id[visible.id].line_positions
                    if position.endpoint_type in (0, 1)
                ],
            )
            for visible in detail.activities
        ])

    def get_courses(self, token: str) -> SharedSessionCoursesResponse | None:
        resolved = self.capabilities.resolve(token)
        if resolved is None:
            return None
        return self.get_courses_for_resolved(resolved)

    def get_courses_for_resolved(
        self, resolved: Session,
    ) -> SharedSessionCoursesResponse | None:
        # Same current shared-visibility recheck as the other shared reads.
        if self.sessions.get_session(resolved.id) is None:
            return None
        if self.courses is None:
            return SharedSessionCoursesResponse(courses=[])
        # Unreadable or unknown-version course files are omitted, never fatal.
        return SharedSessionCoursesResponse(
            courses=self.courses.public_courses_for(resolved),
        )

    def get_track(
        self,
        token: str,
        activity_id: str,
    ) -> ActivityTrackResponse | None:
        resolved = self.capabilities.resolve(token)
        if resolved is None:
            return None
        return self.get_track_for_resolved(resolved, activity_id)

    def get_track_for_resolved(
        self,
        resolved: Session,
        activity_id: str,
    ) -> ActivityTrackResponse | None:
        detail = self.sessions.get_session(resolved.id)
        if detail is None or activity_id not in {
            activity.id for activity in detail.activities
        }:
            return None
        return self.tracks.get_track(activity_id)

    def get_maneuvers(
        self,
        token: str,
        activity_id: str,
    ) -> ActivityManeuverAnalyticsResponse | None:
        resolved = self.capabilities.resolve(token)
        if resolved is None:
            return None
        return self.get_maneuvers_for_resolved(resolved, activity_id)

    def get_maneuvers_for_resolved(
        self,
        resolved: Session,
        activity_id: str,
    ) -> ActivityManeuverAnalyticsResponse | None:
        detail = self.sessions.get_session(resolved.id)
        if detail is None or activity_id not in {
            activity.id for activity in detail.activities
        }:
            return None
        try:
            artifact = get_or_generate_maneuver_analytics(
                activity_id,
                self.track_storage,
                self.analytics_storage,
            )
        except (OSError, ValueError) as error:
            raise ManeuverAnalyticsDataIntegrityError from error
        return ActivityManeuverAnalyticsResponse(
            activity_id=activity_id,
            status=artifact["status"],
            detector_mode=artifact["detector_mode"],
            signal_basis=artifact["signal_basis"],
            reason=artifact.get("reason"),
            maneuvers=[
                ManeuverResponse(**maneuver)
                for maneuver in artifact["maneuvers"]
            ],
        )
