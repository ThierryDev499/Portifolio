# Thierry hero reactions

The active website artwork is now `thierry-reactions-v2.webp`, refined using the
candidate's current GitHub profile photo and the earlier close-up. The matching
source is `thierry-reactions-v2.png`. See [identity-v2.md](identity-v2.md) for the
reference roles, generation prompt and asset verification. The original V1 files
below are retained as the previous design.

Created with the built-in `image_gen` tool on 2026-12-08. Identity reference: `../thierry.jpg`. No image-generation API or CLI was used.

## Files

- `thierry-reactions.png`: original generated RGBA artwork; 1536 x 1024 px; 1,776,319 bytes.
- `thierry-reactions.webp`: WebP quality 92, method 6; 1536 x 1024 px; 169,520 bytes. Compression only; the alpha channel was compared byte-for-byte and is unchanged.
- Canvas: 3 columns x 2 rows; six equal 512 x 512 px cells; row-major ordering. Real alpha transparency (58.69% of pixels fully transparent); generated alpha range 0-254 is preserved.

## Frames

| Index | Column | Row | Pose |
| --- | --- | --- | --- |
| 0 | 0 | 0 | Typing and looking down at the laptop; headset on head. |
| 1 | 1 | 0 | Looking toward the viewer's left; headset on head. |
| 2 | 2 | 0 | Looking toward the viewer's right; headset on head. |
| 3 | 0 | 1 | Facing the visitor with friendly surprise; headset on head. |
| 4 | 1 | 1 | Waving hello; headset around neck. |
| 5 | 2 | 1 | Pointing downward; headset around neck. |

## Generation prompts

Initial direction: one transparent 3 x 2 sprite sheet of the same recognizable young adult man from the reference photo, clean-shaven with short dark-brown hair, seated with an entirely visible plain silver laptop, maroon hoodie and dark headset. Fixed slightly elevated frontal camera, identical scale and composition, six poses in the order above. Premium 3D clay/plastic rendering, soft lighting, generous transparent margins. No text, logos, panels, icons, borders or gridlines.

Refinement: edit the first generated sprite sheet, using the photo only for facial identity. Make the rendering unmistakably stylized 3D with smooth rounded geometry; reduce all six complete character/laptop compositions to roughly 80% of their initial footprint, center each in its square and preserve a common laptop baseline. Keep heads, arms and laptops inside their cells, preserve the pose order, and retain a genuine transparent RGBA cutout without a desk, floor, colored backdrop or painted checkerboard.

The grid is exact; small pose-dependent variations within individual cells are part of the generated artwork. No cropping, compositing, background removal, recoloring or geometric correction was applied after generation.
