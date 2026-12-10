#!/usr/bin/env bash
# Capture PNG screenshots for Anylinux-Metadata apps listed in APPS_FILE and
# file one GitHub issue per app.
#
# Environment:
#   REPO         GitHub repo in owner/name form (default: current repo)
#   APPS_FILE    Newline-separated list of app slugs (default: screenshots-needed.txt)
#   MAX_APPS     Maximum number of apps to process in this run (default: 10)
#   DELAY        Seconds to wait for a window to map (default: 20)
#   SETTLE_DELAY Seconds to wait after mapping before capture (default: 12)
#   SITE_IMAGES  Set to 1 to also check upstream README/site images (default: 1)

set -euo pipefail

REPO="${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
APPS_FILE="${APPS_FILE:-screenshots-needed.txt}"
MAX_APPS="${MAX_APPS:-10}"
DELAY="${DELAY:-20}"
SETTLE_DELAY="${SETTLE_DELAY:-12}"
SITE_IMAGES="${SITE_IMAGES:-1}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
WORK_DIR="${RUNNER_TEMP:-/tmp}/app-capture"
RELEASE_TAG="screenshots-captured"
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"

mkdir -p "$WORK_DIR/out" "$WORK_DIR/bin"
export PATH="$HOME/.local/bin:$PATH"

if command -v bun >/dev/null 2>&1; then
    TS_RUNNER=(bun run)
else
    TS_RUNNER=(node --import tsx)
fi

# Runtime settings for headless GUI apps under Xvfb.
export APPIMAGE_EXTRACT_AND_RUN=1
export ELECTRON_DISABLE_SANDBOX=1
export MOZ_DISABLE_SANDBOX=1
export LIBGL_ALWAYS_SOFTWARE=1
export GALLIUM_DRIVER=llvmpipe
# Force DRI2/swrast rather than DRI3, which Xvfb lacks.
export LIBGL_DRI3_DISABLE=1
export QT_QPA_PLATFORM=${QT_QPA_PLATFORM:-xcb}
export SETTLE_DELAY
export SDL_AUDIODRIVER=${SDL_AUDIODRIVER:-dummy}
export ALSOFT_DRIVERS=${ALSOFT_DRIVERS:-null}
mkdir -p "$HOME/.config/alsa" 2>/dev/null || true
printf 'pcm.!default { type null }\nctl.!default { type null }\n' > "$HOME/.asoundrc"
export DISPLAY="${DISPLAY:-:99}"

# Suppress AppImage desktop integration and Anylinux self-updater prompts.
export DISABLE_AUTO_UPDATES=1
mkdir -p "$HOME/.local/share/appimagekit" "$HOME/.config/auto-updates-policy"
sudo mkdir -p /usr/share/appimagekit /etc/appimagekit 2>/dev/null || true
touch "$HOME/.local/share/appimagekit/no_desktopintegration"
touch "$HOME/.local/share/appimagekit/no_updatecheck"
touch "$HOME/.config/auto-updates-policy/no_updatecheck"
sudo touch /usr/share/appimagekit/no_desktopintegration 2>/dev/null || true
sudo touch /etc/appimagekit/no_desktopintegration 2>/dev/null || true
export DESKTOPINTEGRATION="NO THANKS"

results=()
log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*" | tee -a "$WORK_DIR/log.txt" >&2; }

cleanup() {
    [ -n "${WM_PID:-}" ] && kill "$WM_PID" 2>/dev/null || true
    [ -n "${XVFB_PID:-}" ] && kill "$XVFB_PID" 2>/dev/null || true
}
trap cleanup EXIT

APPS_PATH="$APPS_FILE"
if [[ "$APPS_PATH" != /* ]]; then
    APPS_PATH="$REPO_ROOT/$APPS_FILE"
fi
if [ ! -f "$APPS_PATH" ]; then
    log "error: target list not found: $APPS_PATH"
    exit 1
fi

mapfile -t APPS < <(sed -E 's/#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//' "$APPS_PATH" | grep -v '^$' || true)
log "loaded ${#APPS[@]} candidate app(s) from $APPS_FILE (processing up to $MAX_APPS)"

if ! gh release view "$RELEASE_TAG" -R "$REPO" >/dev/null 2>&1; then
    gh release create "$RELEASE_TAG" -R "$REPO" \
        --latest=false --title "Auto-captured screenshots" \
        --notes "PNG screenshots captured automatically for screenshot-request issues." >/dev/null
fi

Xvfb :99 -screen 0 1280x800x24 +extension GLX +render -noreset >/dev/null 2>&1 &
XVFB_PID=$!
sleep 2
if command -v openbox >/dev/null 2>&1; then
    openbox >/dev/null 2>&1 &
    WM_PID=$!
fi
sleep 1

pick_site_image() {
    local app="$1" json_file="$2"
    local tmp_dir="$WORK_DIR/site-$app"
    rm -rf "$tmp_dir"
    mkdir -p "$tmp_dir"

    local best="" best_area=0 idx=0 url fname geom w h area
    while IFS= read -r url; do
        [ -n "$url" ] || continue
        idx=$((idx + 1))
        fname="$tmp_dir/cand-$idx"
        curl -fsSL --max-time 30 -A "$UA" -L "$url" -o "$fname" 2>/dev/null || continue
        [ -s "$fname" ] || continue
        geom=$(identify -format '%w %h' "${fname}[0]" 2>/dev/null | head -n1 || true)
        w=${geom%% *}; h=${geom##* }
        [[ "${w:-0}" =~ ^[0-9]+$ ]] && [[ "${h:-0}" =~ ^[0-9]+$ ]] || continue
        [ "$w" -ge 200 ] && [ "$h" -ge 200 ] || continue
        area=$((w * h))
        if [ "$area" -gt "$best_area" ]; then
            best_area=$area
            best="$fname"
        fi
    done < <(jq -r '.siteCandidates[]?' "$json_file")

    if [ -n "$best" ]; then
        local dest="$WORK_DIR/site-$app.png"
        if convert "${best}[0]" -resize '1280x800>' -strip "$dest" 2>/dev/null && [ -s "$dest" ]; then
            printf '%s' "$dest"
        fi
    fi
    rm -rf "$tmp_dir"
}

count=0
LAUNCH_PGID=0
for app in "${APPS[@]}"; do
    if [ ! -f "$REPO_ROOT/apps/$app.json" ]; then
        log "SKIP: apps/$app.json does not exist"
        results+=("SKIP $app (missing manifest)")
        continue
    fi

    open_issues=$((gh issue list -R "$REPO" --state open \
        --search "in:title \"Screenshot for $app\"" --json title 2>/dev/null || echo "[]") \
        | jq --arg APP "$app" '[.[] | select(.title == ("Screenshot for " + $APP))] | length' 2>/dev/null || echo 0)
    if [ "${open_issues:-0}" -ge 1 ]; then
        log "SKIP: 'Screenshot for $app' issue already open"
        results+=("SKIP $app (issue already open)")
        continue
    fi

    count=$((count + 1))
    if [ "$count" -gt "$MAX_APPS" ]; then
        log "reached max ($MAX_APPS), stopping"
        break
    fi
    log "===== [$count/$MAX_APPS] $app ====="

    resolve_json="$WORK_DIR/$app.resolve.json"
    resolve_flags=()
    if [ "$SITE_IMAGES" != "1" ]; then
        resolve_flags+=(--no-site-images)
    fi
    if ! "${TS_RUNNER[@]}" "$REPO_ROOT/scripts/resolve-app-capture.ts" "$app" "${resolve_flags[@]}" >"$resolve_json" 2>"$WORK_DIR/$app.resolve.log"; then
        log "resolver failed for $app"
        results+=("FAIL $app (resolve)")
        continue
    fi

    SITE_IMG=""
    if [ "$SITE_IMAGES" = "1" ]; then
        SITE_IMG=$(pick_site_image "$app" "$resolve_json" || true)
        if [ -n "$SITE_IMG" ]; then
            log "site image: $SITE_IMG ($(identify -format '%wx%h' "$SITE_IMG" 2>/dev/null || echo '?'))"
        fi
    fi

    asset_url=$(jq -r '.asset.url // empty' "$resolve_json")
    BIN=""
    if [ -n "$asset_url" ]; then
        BIN="$WORK_DIR/bin/$app.AppImage"
        log "downloading $asset_url..."
        if curl -fsSL --max-time 300 -A "$UA" -L "$asset_url" -o "$BIN" 2>"$WORK_DIR/$app.download.log"; then
            chmod 0555 "$BIN"
        else
            log "download failed for $app"
            rm -f "$BIN"
            BIN=""
        fi
    else
        log "no compatible x86_64 AppImage asset for $app ($(jq -r '.releaseError // "none"' "$resolve_json"))"
    fi

    launch_app() {
        local extra_str="${1:-}"
        local extra_args=()
        if [ -n "$extra_str" ]; then
            read -ra extra_args <<< "$extra_str"
        fi
        mkdir -p "$HOME/.config/$app" 2>/dev/null || true
        setsid nohup dbus-run-session -- "$BIN" "${extra_args[@]}" >"$WORK_DIR/$app.launch.log" 2>&1 &
        echo $! > "$WORK_DIR/$app.pid"
        LAUNCH_PGID=$!
    }

    stop_apps() {
        local pid child wid size rest wpid
        pid=$(cat "$WORK_DIR/$app.pid" 2>/dev/null || true)
        if [ -n "${pid:-}" ]; then
            child=$(pgrep -P "$pid" 2>/dev/null | tail -n1 || true)
            [ -n "${child:-}" ] && kill "$child" 2>/dev/null || true
            sleep 1
            kill -- -"$pid" 2>/dev/null || true
            sleep 1
            kill -9 -- -"$pid" 2>/dev/null || true
            rm -f "$WORK_DIR/$app.pid"
        fi
        while read -r wid size rest; do
            wpid=$(timeout 5 xprop -id "$wid" _NET_WM_PID 2>/dev/null | grep -oE '[0-9]+$' || true)
            [ -n "${wpid:-}" ] || continue
            if [ "${wpid:-0}" -ne "${LAUNCH_PGID:-0}" ] && kill -0 "$wpid" 2>/dev/null; then
                kill -9 "$wpid" 2>/dev/null || true
            fi
        done < <(timeout 10 xwininfo -root -children 2>/dev/null \
            | grep -E '^     0x[0-9a-f]+ ' \
            | awk '{ for (i=1; i<=NF; i++) if ($i ~ /^[0-9]+x[0-9]+\+/) { print $1, $i; break } }' || true)
        sleep 1
    }

    find_main_window() {
        local wid size w h area best="" bestarea=0 fallback="" fallarea=0 wpid pgid
        while read -r wid size rest; do
            w=${size%x*}; h=${size#*x}
            [ -n "${w:-}" ] && [ -n "${h:-}" ] || continue
            area=$((w * h))
            timeout 5 xwininfo -id "$wid" 2>/dev/null | grep -q 'Map State: IsViewable' || continue
            if [ "$area" -gt "$fallarea" ]; then
                fallarea=$area
                fallback=$wid
            fi
            wpid=$(timeout 5 xprop -id "$wid" _NET_WM_PID 2>/dev/null | grep -oE '[0-9]+$' || true)
            [ -n "${wpid:-}" ] || continue
            pgid=$(ps -o pgid= -p "$wpid" 2>/dev/null | tr -d ' ' || true)
            [ "$pgid" = "$LAUNCH_PGID" ] || continue
            if [ "$area" -gt "$bestarea" ]; then
                bestarea=$area
                best=$wid
            fi
        done < <(timeout 10 xwininfo -root -children 2>/dev/null \
            | grep -E '^     0x[0-9a-f]+ ' \
            | awk '{ for (i=1; i<=NF; i++) if ($i ~ /^[0-9]+x[0-9]+\+/) { print $1, $i; break } }' || true)
        printf '%s' "${best:-$fallback}"
    }

    capture_once() {
        rm -rf "$WORK_DIR/out"
        mkdir -p "$WORK_DIR/out"
        launch_app "${1:-}"

        local main_wid="" start_ts=$SECONDS
        while [ "$((SECONDS - start_ts))" -lt "$DELAY" ]; do
            main_wid=$(find_main_window)
            [ -n "$main_wid" ] && break
            sleep 1
        done
        local waited=$((SECONDS - start_ts))

        if [ -n "$main_wid" ]; then
            log "  window found after ${waited}s: $main_wid"
            timeout 5 xdotool windowsize "$main_wid" 1280 800 >/dev/null 2>&1 || \
                log "  windowsize rejected (fixed-size window)"
            log "  settling ${SETTLE_DELAY}s before capture"
            sleep "$SETTLE_DELAY"
        else
            log "  no window found after ${DELAY}s, capturing full root"
            timeout 10 xwininfo -root -tree 2>/dev/null | tail -n 15 > "$WORK_DIR/$app.tree.log" || true
            if [ -s "$WORK_DIR/$app.launch.log" ]; then
                log "  launch log tail:"
                tail -n 10 "$WORK_DIR/$app.launch.log" | tee -a "$WORK_DIR/log.txt" >&2 || true
            fi
        fi

        local root_wid captured="" target
        root_wid=$(timeout 5 xwininfo -display "$DISPLAY" -root 2>/dev/null \
            | awk '/Window id:/{print $4; exit}' || true)
        for target in "${main_wid:-}" "$root_wid"; do
            [ -n "$target" ] || continue
            [ -z "$captured" ] || break
            if command -v xwd >/dev/null 2>&1; then
                timeout 20 xwd -display "$DISPLAY" -silent -id "$target" \
                    -out "$WORK_DIR/out/$app.xwd" >"$WORK_DIR/$app.import.log" 2>&1 || true
                if [ -s "$WORK_DIR/out/$app.xwd" ]; then
                    convert "$WORK_DIR/out/$app.xwd" "$WORK_DIR/out/$app.png" \
                        >>"$WORK_DIR/$app.import.log" 2>&1 || true
                    rm -f "$WORK_DIR/out/$app.xwd"
                fi
            fi
            if [ ! -s "$WORK_DIR/out/$app.png" ]; then
                timeout 20 import -display "$DISPLAY" -window "$target" \
                    "$WORK_DIR/out/$app.png" >>"$WORK_DIR/$app.import.log" 2>&1 || true
            fi
            [ -s "$WORK_DIR/out/$app.png" ] && captured=1 || true
        done
        stop_apps
        if [ -s "$WORK_DIR/out/$app.png" ]; then
            printf '%s' "$WORK_DIR/out/$app.png"
        fi
    }

    is_blank() {
        local colors
        colors=$(identify -format '%k' "$1" 2>/dev/null || echo 999)
        [ "${colors:-999}" -lt 16 ]
    }

    sandbox_hint() {
        grep -qi -E 'no-sandbox|suid sandbox|failed to create sandbox|sandbox helper' \
            "$WORK_DIR/$app.launch.log" 2>/dev/null || return 1
    }

    gpu_hint() {
        grep -qi -E 'gpu process|gpu.*(fail|usable|crash)|vk[A-Za-z]+\(|vulkan|dri3|libOpenGL|libEGL|angle|eglinitialize' \
            "$WORK_DIR/$app.launch.log" 2>/dev/null || return 1
    }

    SHOT=""
    if [ -n "$BIN" ]; then
        SHOT=$(capture_once "")
        if [ -z "$SHOT" ] || is_blank "$SHOT"; then
            if sandbox_hint; then
                log "sandbox error detected, retrying with --no-sandbox"
                SHOT=$(capture_once "--no-sandbox")
            elif gpu_hint; then
                log "GPU error detected, retrying with --no-sandbox --disable-gpu --disable-dev-shm-usage"
                SHOT=$(capture_once "--no-sandbox --disable-gpu --disable-dev-shm-usage")
                if [ -z "$SHOT" ] || is_blank "$SHOT"; then
                    log "still failing, retrying with --use-gl=swiftshader --disable-gpu-compositing"
                    SHOT=$(capture_once "--no-sandbox --disable-gpu --disable-dev-shm-usage --use-gl=swiftshader --disable-gpu-compositing")
                fi
            else
                log "no/blank capture, retrying"
                SHOT=$(capture_once "")
            fi
        fi
    fi

    SHOT_A=""
    if [ -z "$SHOT" ] || [ ! -s "$SHOT" ]; then
        log "capture failed for $app"
        if [ -n "$SITE_IMG" ]; then
            log "falling back to upstream site image"
            SHOT_A="$SITE_IMG"
            SITE_IMG=""
        else
            results+=("FAIL $app (capture)")
            rm -f "$BIN"
            continue
        fi
    elif is_blank "$SHOT"; then
        log "capture looks blank ($(identify -format '%k colors' "$SHOT" 2>/dev/null || echo '?'))"
        if [ -n "$SITE_IMG" ]; then
            log "blank capture, falling back to upstream site image"
            SHOT_A="$SITE_IMG"
            SITE_IMG=""
        else
            results+=("SKIP $app (blank capture)")
            rm -f "$BIN"
            continue
        fi
    else
        SHOT_A="$SHOT"
        convert "$SHOT_A" -resize '1280x800>' -strip "${SHOT_A}.small.png" 2>>"$WORK_DIR/log.txt" || true
        mv -f "${SHOT_A}.small.png" "$SHOT_A" 2>/dev/null || true
    fi

    # Keep consistent <slug>.png filename when uploading primary image.
    UPLOAD_PRIMARY="$WORK_DIR/$app.png"
    cp -f "$SHOT_A" "$UPLOAD_PRIMARY"
    log "ready PNG: $UPLOAD_PRIMARY ($(identify -format '%wx%h, %k colors' "$UPLOAD_PRIMARY" 2>/dev/null || echo 'size?'))"

    if ! gh release upload "$RELEASE_TAG" "$UPLOAD_PRIMARY" -R "$REPO" --clobber >/dev/null 2>&1; then
        log "release upload failed for $UPLOAD_PRIMARY"
        results+=("FAIL $app (upload)")
        rm -f "$BIN"
        continue
    fi
    img_url="https://github.com/$REPO/releases/download/$RELEASE_TAG/$app.png"

    site_url=""
    if [ -n "$SITE_IMG" ] && [ -s "$SITE_IMG" ]; then
        if gh release upload "$RELEASE_TAG" "$SITE_IMG" -R "$REPO" --clobber >/dev/null 2>&1; then
            site_url="https://github.com/$REPO/releases/download/$RELEASE_TAG/$(basename "$SITE_IMG")"
        else
            log "release upload failed for site image $SITE_IMG"
        fi
    fi

    {
        cat <<EOF
This issue was opened automatically for **$app**, whose manifest in \`apps/$app.json\` currently uses only the placeholder \`banner.png\` screenshot.

![captured screenshot of $app]($img_url)

EOF
        if [ -n "$site_url" ]; then
            cat <<EOF
![upstream site image of $app]($site_url)

EOF
        fi
        cat <<EOF
**Checklist**
- [ ] review the screenshot(s) above
- [ ] replace the placeholder entry in \`appstream.media.screenshots\` inside \`apps/$app.json\`
- [ ] close this issue when done
EOF
    } > "$WORK_DIR/$app.body.md"

    if gh issue create -R "$REPO" --title "Screenshot for $app" \
        --body-file "$WORK_DIR/$app.body.md" >"$WORK_DIR/$app.issue.log" 2>&1; then
        result_line=$(tail -n1 "$WORK_DIR/$app.issue.log")
        log "issue created: $result_line"
        results+=("OK $app")
    else
        log "issue creation failed: $(tail -n3 "$WORK_DIR/$app.issue.log")"
        results+=("FAIL $app (issue)")
    fi

    rm -f "$BIN"
    sudo rm -rf /tmp/*"$app"* 2>/dev/null || true
    sudo rm -rf "$HOME/.config/$app" 2>/dev/null || true
done

{
    echo ""
    echo "## Screenshot capture results"
    echo ""
    echo "| result |"
    echo "|---|"
    printf '| %s |\n' "${results[@]:-(no results)}"
    echo ""
    echo "Logs: ${GITHUB_SERVER_URL:-https://github.com}/$REPO/actions/runs/${GITHUB_RUN_ID:-local}"
} >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
printf '%s\n' "${results[@]:-(no results)}"
