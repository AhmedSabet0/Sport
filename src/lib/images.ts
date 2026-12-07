import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PhotoSource = 'camera' | 'library';

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

/** Opens the camera or the photo library. Returns null if the user cancels. */
export async function pickPhoto(source: PhotoSource): Promise<PickedPhoto | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: false };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera permission is needed to photograph equipment.');
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, width: asset.width, height: asset.height };
}

export interface PreparedPhoto {
  uri: string;
  base64: string;
}

/** Downscales the long side to `maxSide` px and re-encodes as JPEG: smaller upload, fewer AI tokens. */
export async function preparePhoto(photo: PickedPhoto, maxSide = 1280): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(photo.uri);
  const landscape = photo.width >= photo.height;
  const longSide = landscape ? photo.width : photo.height;
  if (longSide > maxSide) {
    context.resize(landscape ? { width: maxSide } : { height: maxSide });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error('Could not read the photo.');
  return { uri: saved.uri, base64: saved.base64 };
}

function photoDirectory(): Directory {
  const dir = new Directory(Paths.document, 'equipment-photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Copies a (cache) image into app storage so it survives cache cleanup. Returns the new URI. */
export function persistPhoto(uri: string): string {
  const source = new File(uri);
  const target = new File(photoDirectory(), `${Date.now()}-${Math.round(Math.random() * 1e6)}.jpg`);
  source.copySync(target);
  return target.uri;
}

export function deletePhoto(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing photo is not worth surfacing.
  }
}
