# Sandala ground materials

The following 1K JPEG maps are distributed under [Poly Haven’s CC0 license](https://polyhaven.com/license).

| Source | Creator | Local files | Source tile width |
| --- | --- | --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | `asphalt_02_Diffuse.jpg`, `asphalt_02_nor_gl.jpg` | 3 m |
| [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) | Rob Tuytel | `brown_mud_03_Diffuse.jpg` | 1.3 m |
| [Patterned Paving 02](https://polyhaven.com/a/patterned_paving_02) | Dimitrios Savva | `patterned_paving_02_Diffuse.jpg` | 1.8 m |

The game applies these materials in world coordinates and blends them with procedural wear, rain and the road mask. The textures illustrate surface appearance. They do not document specific paving, damage or road conditions in Sandala.

Vite imports all four maps from this directory. The portable build includes them inline. The renderer shares them across terrain patches and uses 512-pixel copies on Low and on touch devices at Medium. The colour maps are sRGB. The OpenGL normal map contains linear tangent-space data.
