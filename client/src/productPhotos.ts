type ProductPhotos = {
  images?: string[] | null;
  image?: string | null;
};

export function resolveProductPhotos({ images, image }: ProductPhotos): string[] {
  if (images?.length) return images;
  if (image) return [image];
  return [];
}
