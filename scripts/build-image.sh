#!/bin/bash
# Build Alameer firmware with OpenWrt ImageBuilder
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

VER="${OPENWRT_VERSION:-22.03.7}"
TARGET="${TARGET:-ramips}"
SUBTARGET="${SUBTARGET:-mt7620}"
PROFILE="${PROFILE:-phicomm_k2-v22.4}"
MAX_IMAGE_BYTES="${MAX_IMAGE_BYTES:-6500000}"

IB_NAME="openwrt-imagebuilder-${VER}-${TARGET}-${SUBTARGET}.Linux-x86_64"

# إنشاء مجلدات العمل دائماً (هذا كان سبب الفشل السابق)
mkdir -p work out/"$PROFILE"

# استخدم ImageBuilder الممرر من الـ workflow إن وجد
if [[ -n "${IMAGEBUILDER:-}" && -f "${IMAGEBUILDER}/Makefile" ]]; then
  IB_DIR="$IMAGEBUILDER"
  echo "Using ImageBuilder from IMAGEBUILDER: $IB_DIR"
else
  IB_DIR="$ROOT/work/$IB_NAME"
  if [[ ! -f "$IB_DIR/Makefile" ]]; then
    case "$VER" in
      24.*|23.05*) EXT="tar.zst" ;;
      *)           EXT="tar.xz"  ;;
    esac
    IB_URL="https://downloads.openwrt.org/releases/${VER}/targets/${TARGET}/${SUBTARGET}/${IB_NAME}.${EXT}"
    echo "Downloading: $IB_URL"
    wget -q -O "$ROOT/work/$IB_NAME.$EXT" "$IB_URL"
    rm -rf "$IB_DIR"
    mkdir -p "$IB_DIR"
    if [[ "$EXT" = "tar.zst" ]]; then
      tar --use-compress-program=unzstd -xf "$ROOT/work/$IB_NAME.$EXT" -C "$IB_DIR" --strip-components=1
    else
      tar -xf "$ROOT/work/$IB_NAME.$EXT" -C "$IB_DIR" --strip-components=1
    fi
  fi
fi

[[ -f "$IB_DIR/Makefile" ]] || { echo "ERROR: ImageBuilder not found at $IB_DIR"; exit 1; }
echo "ImageBuilder ready at: $IB_DIR"

# تحقق من وجود الـ profile واطبع المتوفر عند الفشل
if ! grep -q "Profile:.*${PROFILE}" "$IB_DIR/.targetinfo" 2>/dev/null; then
  echo "WARNING: profile '$PROFILE' not found in $IB_DIR/.targetinfo"
  echo "Available profiles:"
  grep "Profile:" "$IB_DIR/.targetinfo" | sed 's/^/  /' || true
fi

# Stage overlay files
rm -rf work/files
if [ -d files ]; then
  cp -a files work/files
else
  echo "WARNING: 'files/' directory not found, using empty overlay"
  mkdir -p work/files
fi

[ "${BUILD_REGDB:-0}" = "1" ] && ./scripts/build-regdb.sh work/files
[ -x scripts/inject-theme-assets.sh ] && ./scripts/inject-theme-assets.sh work/files "$VER"

# chmod آمن
for d in work/files/usr/sbin work/files/etc/init.d work/files/etc/uci-defaults work/files/usr/libexec/rpcd; do
  [[ -d "$d" ]] && find "$d" -type f -exec chmod 755 {} +
done
find scripts -maxdepth 1 -name '*.sh' -type f -exec chmod 755 {} +

# اختيار حزمة wpad حسب إصدار OpenWrt
case "$VER" in
  23.05*|24.*) WPAD="wpad-basic-mbedtls" ;;
  *)           WPAD="wpad-basic-wolfssl" ;;
esac

BASE="luci-base luci-mod-admin-full luci-theme-bootstrap uhttpd uhttpd-mod-ubus"
FULL="$BASE iw -$WPAD $WPAD"
LITE="$BASE iw"
MIN="$BASE iw"

built=0
for tier in FULL LITE MIN; do
  PKGS="${!tier}"
  echo "=== Tier $tier: $PKGS"

  rm -rf "$IB_DIR/bin/targets/${TARGET}/${SUBTARGET}"

  LOG="$ROOT/work/build-${tier}.log"
  set +e
  make -C "$IB_DIR" image PROFILE="$PROFILE" PACKAGES="$PKGS" FILES="$ROOT/work/files" >"$LOG" 2>&1
  RC=$?
  set -e

  if [ $RC -ne 0 ]; then
    echo "Tier $tier failed (exit $RC). Last 80 log lines:"
    tail -n 80 "$LOG" || true
    continue
  fi

  SYS=$(find "$IB_DIR/bin/targets/${TARGET}/${SUBTARGET}" -maxdepth 1 -type f -name "*${PROFILE}*sysupgrade.bin" | head -n1)
  if [ -z "$SYS" ]; then
    echo "Tier $tier: no sysupgrade image found"
    ls -la "$IB_DIR/bin/targets/${TARGET}/${SUBTARGET}" 2>/dev/null || true
    continue
  fi

  SIZE=$(stat -c %s "$SYS")
  echo "sysupgrade size: $SIZE (max $MAX_IMAGE_BYTES)"

  if [ "$SIZE" -le "$MAX_IMAGE_BYTES" ]; then
    built=1
    echo "$tier" > out/"$PROFILE"/TIER.txt
    break
  else
    echo "Tier $tier: image too large, trying next tier"
  fi
done

[ "$built" = 1 ] || { echo "ERROR: all tiers failed or produced oversized images"; exit 1; }

cp "$IB_DIR"/bin/targets/${TARGET}/${SUBTARGET}/*"$PROFILE"*.bin out/"$PROFILE"/
ls -l out/"$PROFILE"
