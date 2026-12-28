"""Longform 2,000-chapter engine for vi-story-creator."""
from .bca import assemble_context_pack, est_tokens, pending_rollup_ranges
from .canon_validator import (
    BEAT_AUDIT_KEYS,
    LOGIC_AUDIT_KEYS,
    REQUIRED_CRAFT_SCORES,
    VALID_CONFLICT_TYPES,
    pacing_report,
    save_critic_report,
    validate_arc_outline,
    validate_beat_plan,
    validate_chapter_plan,
    validate_critic_report,
)
from .story_db import (
    VALID_EVENT_TYPES,
    append_event,
    export_world_state_snapshot,
    init_db,
    migrate_from_world_state_json,
    open_story_db,
    rebuild_projections,
    search_summaries,
    upsert_summary,
)
from .style_metrics import (
    analyze_chapter_prose,
    find_cross_chapter_repeats,
    find_habit_ticks,
)

__all__ = [
    "BEAT_AUDIT_KEYS",
    "LOGIC_AUDIT_KEYS",
    "REQUIRED_CRAFT_SCORES",
    "VALID_CONFLICT_TYPES",
    "VALID_EVENT_TYPES",
    "analyze_chapter_prose",
    "append_event",
    "assemble_context_pack",
    "est_tokens",
    "export_world_state_snapshot",
    "find_cross_chapter_repeats",
    "find_habit_ticks",
    "init_db",
    "migrate_from_world_state_json",
    "open_story_db",
    "pacing_report",
    "pending_rollup_ranges",
    "rebuild_projections",
    "save_critic_report",
    "search_summaries",
    "upsert_summary",
    "validate_arc_outline",
    "validate_beat_plan",
    "validate_chapter_plan",
    "validate_critic_report",
]
