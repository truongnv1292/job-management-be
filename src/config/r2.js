/**
 * r2.js — Khởi tạo AWS S3 Client kết nối Cloudflare R2 (lazy init)
 * Chỉ yêu cầu đủ biến R2_* khi thực sự gọi uploadToR2()
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import crypto from 'crypto';
import { env } from './env.js';

let cachedR2Client = null;

function getR2Client() {
  if (
    !env.R2_ACCOUNT_ID ||
    !env.R2_ACCESS_KEY_ID ||
    !env.R2_SECRET_ACCESS_KEY ||
    !env.R2_BUCKET_NAME ||
    !env.R2_PUBLIC_URL
  ) {
    const error = new Error(
      'Chưa cấu hình đầy đủ Cloudflare R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL)'
    );
    error.statusCode = 503;
    throw error;
  }

  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  return cachedR2Client;
}

/**
 * Upload buffer lên Cloudflare R2
 * @param {Buffer} buffer - Nội dung file từ Multer memoryStorage
 * @param {string} [mimeType='image/jpeg'] - MIME type của file
 * @param {string} [folder='avatars'] - Thư mục / prefix trên bucket R2
 * @returns {Promise<string>} Public URL của file trên Cloudflare R2
 */
export async function uploadToR2(buffer, mimeType = 'image/jpeg', folder = 'avatars') {
  const client = getR2Client();

  const extMap = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const ext = extMap[mimeType] || 'jpg';
  const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  const key = `${folder}/${fileName}`;

  await client.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    })
  );

  return `${env.R2_PUBLIC_URL.replace(/\/+$/, '')}/${key}`;
}
