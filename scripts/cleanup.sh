#!/bin/bash
# ===============================
# 🧹 Docker Image Cleanup Script
# Keeps the newest N tagged builds of an image and removes older ones.
# Usage: ./scripts/cleanup.sh <image_name> [keep_count]
#
# Environment options:
#   DRY_RUN=1         Print what would be removed without removing it.
#   PRUNE_DANGLING=1  Also run `docker image prune -f` after trimming.
# ===============================

APP_IMAGE="${1:-}"
KEEP="${2:-5}"
DRY_RUN="${DRY_RUN:-0}"
PRUNE_DANGLING="${PRUNE_DANGLING:-0}"

if [ -z "$APP_IMAGE" ]; then
    echo "❌ Error: image name is required."
    echo "   Usage: ./scripts/cleanup.sh <image_name> [keep_count]"
    exit 1
fi

if ! [[ "$KEEP" =~ ^[0-9]+$ ]]; then
    echo "❌ Error: keep_count must be a non-negative integer."
    exit 1
fi

echo "🔍 Checking builds for: $APP_IMAGE (keeping newest $KEEP)"

# Never remove images referenced by a container, running or stopped.
USED_IDS=""
CONTAINERS=$(docker ps -aq)
if [ -n "$CONTAINERS" ]; then
    USED_IDS=$(
        docker inspect --format '{{.Image}}' $CONTAINERS 2>/dev/null \
            | sed 's/^sha256://' \
            | cut -c1-12 \
            | sort -u
    )
fi

is_in_use() {
    local id="$1"
    [ -n "$USED_IDS" ] && grep -qx "$id" <<< "$USED_IDS"
}

REMOVE_REFS=()
POSITION=0

# Newest first. CreatedAt is ISO-like, so reverse lexical sorting is chronological.
while IFS='|' read -r created tag id; do
    [ -z "$tag" ] && continue
    [ "$tag" = "latest" ] && continue

    POSITION=$((POSITION + 1))

    # Keep the newest N tags regardless of container usage.
    if [ "$POSITION" -le "$KEEP" ]; then
        continue
    fi

    # Beyond the limit, still protect anything attached to a container.
    if is_in_use "$id"; then
        echo "⏭️  Skipping $APP_IMAGE:$tag (used by a container)"
        continue
    fi

    REMOVE_REFS+=("$APP_IMAGE:$tag")
done < <(docker images "$APP_IMAGE" --format '{{.CreatedAt}}|{{.Tag}}|{{.ID}}' | sort -r)

if [ ${#REMOVE_REFS[@]} -eq 0 ]; then
    echo "✅ Nothing to remove, already within limit of $KEEP."
else
    echo "🗑️  Removing ${#REMOVE_REFS[@]} old build(s)..."
    for ref in "${REMOVE_REFS[@]}"; do
        if [ "$DRY_RUN" = "1" ]; then
            echo "   [dry-run] docker rmi $ref"
        else
            docker rmi "$ref" || echo "⚠️  Could not remove $ref"
        fi
    done
    [ "$DRY_RUN" = "1" ] || echo "✅ Removed ${#REMOVE_REFS[@]} old build(s)."
fi

if [ "$PRUNE_DANGLING" = "1" ]; then
    echo "🧹 Pruning dangling images..."
    if [ "$DRY_RUN" = "1" ]; then
        echo "   [dry-run] docker image prune -f"
    else
        docker image prune -f
    fi
fi

echo "✅ Cleanup complete for $APP_IMAGE."
