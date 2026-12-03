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

# استخدم ImageBuilder الممرر من الـ workflow إن وجد
if [[ -n "${IMAGEBUILDER:-}" && -f "${IMAGEBUILDER}/Makefile" ]]; then
  IB_DIR="$IMAGEBUILDER"
else
  IB_DIR="$ROOT/work/$IB_NAME"
  if [[ ! -f "$IB_DIR/Makefile" ]]; then
    mkdir -p "$ROOT/work"
    case "$VER" in
      24.*) EXT="tar.zst" ;;
      *)    EXT="tar.xz" ;;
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

mkdir -p out/"$PROFILE"

# Stage overlay files
rm -rf work/files && cp -a files work/files
[ "${BUILD_REGDB:-0}" = "1" ] && ./scripts/build-regdb.sh work/files
./scripts/inject-theme-assets.sh work/files "$VER"

# chmod آمن حتى لا يفشل عند عدم وجود ملفات مطابقة
for d in work/files/usr/sbin work/files/etc/init.d work/files/etc/uci-defaults work/files/usr/libexec/rpcd; do
  [[ -d "$d" ]] && find "$d" -type f -exec chmod 755 {} +
done
find scripts -maxdepth 1 -name '*.sh' -type f -exec chmod 755 {} +

# اختيار حزمة wpad حسب إصدار OpenWrt
case "$VER" in
  23.*|24.*) WPAD="wpad-basic-mbedtls" ;;
  *)        WPAD="wpad-basic-wolfssl" ;;
esac

BASE="luci-base luci-mod-admin-full luci-theme-bootstrap uhttpd uhttpd-mod-ubus"
FULL="$BASE iw -$WPAD $WPAD"
LITE="$BASE iw"
MIN="$BASE iw"

built=0
for tier in FULL LITE MIN; do
  PKGS="${!tier}"
  echo "=== Tier $tier: $PKGS"

  # تنظيف مخرجات المحاولة السابقة
  rm -rf "$IB_DIR/bin/targets/${TARGET}/${SUBTARGET}"

  LOG="$ROOT/work/build-${tier}.log"
  set +e
  make -C "$IB_DIR" image PROFILE="$PROFILE" PACKAGES="$PKGS" FILES="$ROOT/work/files" >"$LOG" 2>&1
  RC=$?
  set -e

  if [ $RC -ne 0 ]; then
    echo "Tier $tier failed (exit $RC). Last log lines:"
    tail -n 40 "$LOG" || true
    continue
  fi

  SYS=$(find "$IB_DIR/bin/targets/${TARGET}/${SUBTARGET}" -maxdepth 1 -type f -name "*${PROFILE}*sysupgrade.bin" | head -n1)
  if [ -z "$SYS" ]; then
    echo "Tier $tier: no sysupgrade image found"
    continue
  fi

  SIZE=$(stat -c %s "$SYS")
  echo "sysupgrade size: $SIZE (max $MAX_IMAGE_BYTES)"

  if [ "$SIZE" -le "$MAX_IMAGE_BYTES" ]; then
    built=1
    echo "$tier" > out/"$PROFILE"/TIER.txt
    break
  fi
done

[ "$built" = 1 ] || { echo "ERROR: image too large or all tiers failed"; exit 1; }

cp "$IB_DIR"/bin/targets/${TARGET}/${SUBTARGET}/*"$PROFILE"*.bin out/"$PROFILE"/
ls -l out/"$PROFILE"
