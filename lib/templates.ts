import { MODELS } from "@/config/econ";
import { baseCredits } from "@/lib/econ";
import type { Category } from "@/config/econ";
import type { InputField } from "@/lib/db";

export type SpaceTemplate = {
  slug: string;
  name: string;
  category: Category;
  description: string;
  kind: "image" | "video";
  inputs: InputField[];
  promptTemplate: string;
  shotList: string[];
  outputCount: number;
  aspect: "square" | "wide";
  coverPrompt: string;
};

// The three founding Spaces. Catalogue Pack is published through onboarding; the seed script adds the other two.
export const TEMPLATES: Record<"catalogue" | "blockworld" | "brickmini", SpaceTemplate> = {
  catalogue: {
    slug: "catalogue-pack",
    name: "Catalogue Pack",
    category: "Ads",
    description: "Upload one product photo and get four clean catalogue shots: white background, lifestyle, detail and flat lay.",
    kind: "image",
    inputs: [
      { key: "photo", label: "Product photo", type: "image" },
      { key: "brief", label: "Short brief", type: "text", placeholder: "e.g. matte black steel water bottle for gym-goers" },
    ],
    promptTemplate:
      "Professional e-commerce catalogue photograph of this product: {photo}. Brief: {brief}. Photorealistic, high detail, commercial product photography.",
    shotList: [
      "Shot on a pure white seamless background, soft even studio lighting, product centred, sharp focus.",
      "Lifestyle scene showing the product in natural everyday use, warm daylight, shallow depth of field.",
      "Extreme close-up detail shot of the product's texture, material and finish, macro lens.",
      "Flat lay from directly above on a neutral surface with a few complementary props, clean composition.",
    ],
    outputCount: 4,
    aspect: "square",
    coverPrompt:
      "Professional e-commerce catalogue photograph of a matte black steel water bottle on a pure white seamless background, soft studio lighting, photorealistic",
  },
  blockworld: {
    slug: "blocky-world-video",
    name: "Blocky World Video",
    category: "Film",
    description:
      "Turn a short clip into a Minecraft-style blocky animation. We take four key frames from your video, rebuild each one in cubes and pixel textures, and play them back as a short animated clip.",
    kind: "video",
    inputs: [
      { key: "video", label: "Your video (we use up to 6 seconds)", type: "video" },
      { key: "vibe", label: "World or vibe", type: "text", placeholder: "e.g. sunset over a jungle village" },
    ],
    promptTemplate:
      "Minecraft-style voxel game screenshot. The whole scene is rebuilt from cubes with pixel-art block textures: {video}. Setting and mood: {vibe}. Square-headed blocky characters, voxel terrain and voxel buildings, 3D block game render, nothing smooth or realistic.",
    shotList: [],
    outputCount: 4,
    aspect: "wide",
    coverPrompt:
      "Minecraft-style voxel game render of a person skateboarding through a blocky jungle village at sunset, cubes and pixel textures, cinematic wide shot",
  },
  brickmini: {
    slug: "brick-mini-me",
    name: "Brick Mini Me",
    category: "Characters",
    description:
      "Upload a photo of yourself, a friend or a pet and get a LEGO-style miniature: a glossy toy-brick minifigure with your outfit, hair and colours.",
    kind: "image",
    inputs: [
      { key: "photo", label: "Photo of a person or pet", type: "image" },
      { key: "details", label: "Extra details (optional)", type: "text", placeholder: "e.g. holding a coffee cup", optional: true },
    ],
    promptTemplate:
      "LEGO-style toy minifigure. A glossy injection-moulded plastic brick minifigure of {photo}. Cylindrical toy head with a simple printed face, C-shaped claw hands, blocky moulded legs, outfit and colours printed on the plastic. {details}. Made entirely of toy bricks, macro toy photography, tilt-shift, not a real person.",
    shotList: [
      "Full-body front view standing on a small green brick baseplate, clean studio background.",
      "Three-quarter view inside a small brick-built diorama that matches the original setting.",
    ],
    outputCount: 2,
    aspect: "square",
    coverPrompt:
      "LEGO-style plastic toy brick minifigure of a young woman in a denim jacket and white sneakers holding a coffee cup, standing on a green brick baseplate, macro photography, tilt-shift",
  },
};

export const builderModels = () =>
  Object.entries(MODELS).map(([id, m]) => ({ id, label: m.label, listPrice: m.listPriceUsd, base: baseCredits(m.listPriceUsd) }));
