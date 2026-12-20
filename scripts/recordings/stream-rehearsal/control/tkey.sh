# Source this file: puts the stored tangle CLI login into TANGLE_API_KEY for this
# shell only. Never echo the variable; never pass it into a box.
_v=$(security find-generic-password -s tangle-sandbox-cli -a profile:default -w 2>/dev/null)
case "$_v" in tangle-base64:*) _v=$(printf %s "${_v#tangle-base64:}" | base64 -d) ;; esac
export TANGLE_API_KEY="$_v"
unset _v
[ -n "$TANGLE_API_KEY" ] && echo "tkey: key loaded (${#TANGLE_API_KEY} chars)" || echo "tkey: no key found" >&2
