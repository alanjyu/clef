# Clef
## Link previews

Sharing metadata is written directly in `src/index.html` for crawlers that do
not run JavaScript. The local build copies `src/img/social/clef-preview.png` to
`docs/clef-preview.png`, matching its absolute Open Graph image URL. The preview
is excluded from offline practice downloads.
