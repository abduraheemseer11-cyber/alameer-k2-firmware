#!/bin/bash
# Build Alameer firmware with OpenWrt ImageBuilder
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

# استخدام إصدار OpenWrt من بيئة GitHub Actions، مع تعيين 24.10.8 كافتراضي
VER="${OPENWRT_VERSION:-24.10.8}"
PROFILE="${PROFILE:-phicomm_k2-v22.4}"
MAX_IMAGE_BYTES="${MAX_IMAGE_BYTES:-6500000}"

IB_NAME="openwrt-imagebuilder-${VER}-ramips-mt7620.Linux-x86_64"
# استخدام الامتداد .tar.zst للإصدارات الحديثة
IB_URL="https://downloads.openwrt.org/releases/${VER}/targets/ramips/mt7620/${IB_NAME}.tar.zst"

mkdir -p work out/"$PROFILE"

# تحميل واستخراج ImageBuilder إذا لم يكن موجوداً
if [ ! -d "work/$IB_NAME" ]; then
  if [ ! -f "work/$IB_NAME.tar.zst" ]; then
    echo "Downloading ImageBuilder for version $VER..."
    wget -q -O "work/$IB_NAME.tar.zst" "$IB_URL"
  fi
  echo "Extracting ImageBuilder..."
  tar --use-compress-program=unzstd -xf "work/$IB_NAME.tar.zst" -C work
fi

# تجهيز ملفات النظام (Overlay)
rm -rf work/files && cp -a files work/files
[ "${BUILD_REGDB:-0}" = "1" ] && ./scripts/build-regdb.sh work/files
./scripts/inject-theme-assets.sh work/files "$VER"
chmod 755 work/files/usr/sbin/* work/files/etc/init.d/* work/files/etc/uci-defaults/* work/files/usr/libexec/rpcd/*

# إضافة حزم أساسية لمنع أخطاء التبعيات (libc, libgcc) وضمان عمل الواي فاي (wpad)
BASE="luci-base luci-mod-admin-full luci-theme-bootstrap uhttpd uhttpd-mod-ubus wpad-basic-wolfssl libc libgcc"
FULL="$BASE iw"
LITE="$BASE iw"
MIN="$BASE iw"

built=0
for tier in FULL LITE MIN; do
  PKGS="${!tier}"
  echo "=== Building Tier $tier: $PKGS"
  
  # بناء الصورة
  make -C "work/$IB_NAME" image PROFILE="$PROFILE" PACKAGES="$PKGS" FILES="$ROOT/work/files" >/dev/null
  
  # البحث عن ملف الصورة الناتج
  SYS=$(ls work/$IB_NAME/bin/targets/ramips/mt7620/*"$PROFILE"*sysupgrade.bin | head -n1)
  SIZE=$(stat -c %s "$SYS")
  echo "sysupgrade size: $SIZE (max $MAX_IMAGE_BYTES)"
  
  # التحقق من الحجم
  if [ "$SIZE" -le "$MAX_IMAGE_BYTES" ]; then 
    built=1; 
    echo "$tier" > out/"$PROFILE"/TIER.txt; 
    break; 
  fi
done

# إذا لم يتم بناء أي صورة بسبب الحجم
[ "$built" = 1 ] || { echo "ERROR: image too large even for MIN tier"; exit 1; }

# نسخ الملفات النهائية إلى مجلد الإخراج
cp work/$IB_NAME/bin/targets/ramips/mt7620/*"$PROFILE"*.bin out/"$PROFILE"/
ls -l out/"$PROFILE"
