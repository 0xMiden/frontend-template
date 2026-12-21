#!/bin/bash
# Validates that required .masp contract artifacts exist in public/packages/.
# Run before build or as a standalone check.

cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || cd "$(dirname "$0")/../.." || exit 1

PACKAGES_DIR="public/packages"
ERRORS=0

if [ ! -d "$PACKAGES_DIR" ]; then
  echo "ERROR: $PACKAGES_DIR directory does not exist"
  exit 1
fi

echo "Contract artifacts in $PACKAGES_DIR:"
for name in counter-account increment-note; do
  file="$PACKAGES_DIR/$name.masp"
  if [ ! -f "$file" ]; then
    echo "  ERROR: $file is missing"
    ERRORS=$((ERRORS + 1))
    continue
  fi
  SIZE=$(wc -c < "$file" | tr -d ' ')
  if [ "$SIZE" -eq 0 ]; then
    echo "  ERROR: $file is empty (0 bytes)"
    ERRORS=$((ERRORS + 1))
  elif [ "$SIZE" -lt 100 ]; then
    echo "  WARN:  $file is suspiciously small ($SIZE bytes)"
  else
    echo "  OK:    $file ($SIZE bytes)"
  fi
done

if [ $ERRORS -gt 0 ]; then
  echo ""
  echo "$ERRORS artifact(s) have errors. Rebuild contracts with 'cargo run --release --locked --bin assemble'."
  exit 1
fi

echo ""
echo "Both packages are present and nonempty."
exit 0
