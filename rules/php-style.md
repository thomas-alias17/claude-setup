# PHP call style

- Import classes with `use`, including in docblocks. Never an inline fully qualified name.
- A call that passes a bool, a null or several same-looking positional values uses named arguments, one per line, trailing comma.
- Apply to calls you add or change; don't rename unrelated call sites.
