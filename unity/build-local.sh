#!/usr/bin/env bash
# Local Unity batchmode build on this VM. Usage: build-local.sh android|ios|scene
# Why this exists (2026-12-14 first-compile lane):
#  - Workspace dirs are setgid nogroup; UPM's atomic-write chown then fails
#    (no CAP_CHOWN). Build in ~/nr-unity-build (setgid stripped), sync back.
#  - Registry packages whose tarballs carry foreign ownership fail UPM
#    extraction the same way; they are embedded under Packages/ instead.
#  - sdkmanager/Gradle choke on credentialled proxy env vars; pass proxy as
#    Java system properties and unset the env vars for the build.
#  - Personal licence entitlement is machine-bound and vanished after a VM
#    restart; re-activate (sign-in persists) before building.
set -euo pipefail
TARGET="${1:-android}"
SRC="$HOME/workspace/northern-reign/unity/NorthernReignUnity"
BLD="$HOME/nr-unity-build"
UNITY="$HOME/Unity/Hub/Editor/6000.3.30f1/Editor/Unity"
CLI="$HOME/workspace/unity-tools/cli/bin/unity"

"$CLI" license activate --personal --accept-eula >/dev/null 2>&1 || true

mkdir -p "$BLD"; chmod g-s "$BLD" || true
cp -a --reflink=auto "$SRC/Assets" "$SRC/Packages" "$SRC/ProjectSettings" "$BLD/"
find "$BLD" -maxdepth 2 -type d -exec chmod g-s {} + 2>/dev/null || true
mkdir -p "$BLD/logs"

export NR_PROXY="${https_proxy:-${HTTPS_PROXY:-${http_proxy:-}}}"
export JAVA_HOME="$HOME/Unity/Hub/Editor/6000.3.30f1/Editor/Data/PlaybackEngines/AndroidPlayer/OpenJDK"
export PATH="$JAVA_HOME/bin:$PATH"
eval "$(python3 - <<'PY'
import os,urllib.parse,shlex
u=urllib.parse.urlparse(os.environ.get('https_proxy') or os.environ.get('HTTPS_PROXY') or os.environ.get('http_proxy',''))
if u.hostname:
    opts=f"-Dhttp.proxyHost={u.hostname} -Dhttp.proxyPort={u.port} -Dhttps.proxyHost={u.hostname} -Dhttps.proxyPort={u.port}"
    if u.username: opts+=f" -Dhttp.proxyUser={urllib.parse.unquote(u.username)} -Dhttps.proxyUser={urllib.parse.unquote(u.username)}"
    if u.password: opts+=f" -Dhttp.proxyPassword={urllib.parse.unquote(u.password)} -Dhttps.proxyPassword={urllib.parse.unquote(u.password)}"
    # preferIPv4Stack: Gradle daemon dies scanning IPv6 interfaces in this VM
    # ("Could not dispatch a message to the daemon"); forcing IPv4 fixes it.
    print("export JAVA_TOOL_OPTIONS="+shlex.quote(opts+" -Djava.net.preferIPv4Stack=true"))
    print("export GRADLE_OPTS="+shlex.quote(opts+" -Djava.net.preferIPv4Stack=true"))
PY
)"
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY
export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:-} -Djava.net.preferIPv4Stack=true"
# Unity strips JAVA_TOOL_OPTIONS from its Gradle subprocess; JDK_JAVA_OPTIONS
# survives and the daemon inherits it. This is the one that fixes Gradle.
export JDK_JAVA_OPTIONS="-Djava.net.preferIPv4Stack=true"
# ...but its NOTE line breaks AGP's prefab tool. Better: a wrapper JDK whose
# bin/java injects the flag silently. BuildScript prefers ~/nr-jdk if present.
if [ ! -x "$HOME/nr-jdk/bin/java" ]; then
  rm -rf "$HOME/nr-jdk"; mkdir -p "$HOME/nr-jdk"; chmod g-s "$HOME/nr-jdk" || true
  for d in "$JAVA_HOME"/*; do ln -sfn "$d" "$HOME/nr-jdk/$(basename "$d")"; done
  rm "$HOME/nr-jdk/bin"; mkdir -p "$HOME/nr-jdk/bin"; chmod g-s "$HOME/nr-jdk/bin" || true
  for f in "$JAVA_HOME/bin"/*; do ln -sfn "$f" "$HOME/nr-jdk/bin/$(basename "$f")"; done
  rm "$HOME/nr-jdk/bin/java"
  printf '#!/bin/sh\nexec "%s/bin/java" -Djava.net.preferIPv4Stack=true "$@"\n' "$JAVA_HOME" > "$HOME/nr-jdk/bin/java"
  chmod +x "$HOME/nr-jdk/bin/java"
fi
unset JDK_JAVA_OPTIONS
# Gradle daemon dies instantly with the setgid ~/.gradle; give it its own home.
export GRADLE_USER_HOME="$HOME/nr-gradle-home"
mkdir -p "$GRADLE_USER_HOME"; chmod g-s "$GRADLE_USER_HOME" || true
# Unity strips JAVA_TOOL_OPTIONS from the Gradle subprocess and invokes
# GradleMain directly (GRADLE_OPTS unread), so daemon JVM opts + proxy must
# come from $GRADLE_USER_HOME/gradle.properties. Written here, never committed
# (contains proxy credentials from the environment).
if [ ! -f "$GRADLE_USER_HOME/truststore.jks" ] && [ -f /usr/local/share/ca-certificates/hatch-egress-ca.crt ]; then
  cp "$JAVA_HOME/lib/security/cacerts" "$GRADLE_USER_HOME/truststore.jks"
  chmod u+w "$GRADLE_USER_HOME/truststore.jks"
  "$JAVA_HOME/bin/keytool" -importcert -noprompt -alias hatch-egress \
    -file /usr/local/share/ca-certificates/hatch-egress-ca.crt \
    -keystore "$GRADLE_USER_HOME/truststore.jks" -storepass changeit >/dev/null 2>&1 || true
fi
python3 - <<'PY'
import os,urllib.parse
lines=["org.gradle.jvmargs=-Xmx2048m -Djava.net.preferIPv4Stack=true",
       # dl.google.com TLS is proxy-intercepted; Java needs the egress CA.
       "systemProp.javax.net.ssl.trustStore="+os.path.join(os.environ["GRADLE_USER_HOME"],"truststore.jks"),
       "systemProp.javax.net.ssl.trustStorePassword=changeit"]
u=urllib.parse.urlparse(os.environ.get('NR_PROXY',''))
if u.hostname:
    for s in ("http","https"):
        lines.append(f"systemProp.{s}.proxyHost={u.hostname}")
        lines.append(f"systemProp.{s}.proxyPort={u.port}")
        if u.username: lines.append(f"systemProp.{s}.proxyUser={urllib.parse.unquote(u.username)}")
        if u.password: lines.append(f"systemProp.{s}.proxyPassword={urllib.parse.unquote(u.password)}")
path=os.path.join(os.environ["GRADLE_USER_HOME"],"gradle.properties")
open(path,"w").write("\n".join(lines)+"\n")
os.chmod(path,0o600)
PY

case "$TARGET" in
  scene)   METHOD="NorthernReign.EditorTools.SceneSetup.CreateSliceScene"; BT="" ;;
  android) METHOD="NorthernReign.EditorTools.BuildScript.BuildAndroid"; BT="-buildTarget Android" ;;
  ios)     METHOD="NorthernReign.EditorTools.BuildScript.BuildIosXcodeProject"; BT="-buildTarget iOS" ;;
  *) echo "usage: $0 scene|android|ios"; exit 2 ;;
esac

cd "$BLD"
nice -n 10 "$UNITY" -batchmode -nographics -projectPath . $BT \
  -executeMethod "$METHOD" -quit -logFile "$BLD/logs/$TARGET.log"
grep -E "NR_UNITY" "$BLD/logs/$TARGET.log" || true

# Sync generated scene/settings/metas + builds back to the workspace project.
mkdir -p "$SRC/Assets/Scenes" "$SRC/Builds"
cp -a "$BLD/Assets/Scenes/." "$SRC/Assets/Scenes/" 2>/dev/null || true
cp -a "$BLD/ProjectSettings/." "$SRC/ProjectSettings/"
cp "$BLD/Packages/packages-lock.json" "$SRC/Packages/packages-lock.json" 2>/dev/null || true
cp -a "$BLD/Builds/." "$SRC/Builds/" 2>/dev/null || true
du -sh "$SRC/Builds"/* 2>/dev/null || true
ls -lh "$SRC/Builds/Android/NorthernReign.apk" 2>/dev/null || true
