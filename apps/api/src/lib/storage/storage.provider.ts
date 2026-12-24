export interface StorageProvider {
  uploadFile(file: Express.Multer.File, destinationPath: string): Promise<string>;
  deleteFile(objectKey: string): Promise<boolean>;
  exists(objectKey: string): Promise<boolean>;
  readFile(objectKey: string): Promise<Buffer>;
  getPublicUrl(objectKey: string): string;
  getSignedUrl(objectKey: string): Promise<string>;
  checkConnectivity(): Promise<boolean>;
}
