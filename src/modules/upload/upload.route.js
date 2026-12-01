/**
 * upload.route.js — Route upload ảnh lên Cloudflare R2
 */

import { Router } from 'express';
import { uploadFile } from '../../middlewares/upload.middleware.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { uploadToR2 } from '../../config/r2.js';
import { success, fail } from '../../utils/apiResponse.js';

const router = Router();
const ALLOWED_FOLDERS = new Set(['avatars', 'mockups', 'proofs', 'previews', 'attachments', 'general']);

router.use(authenticate);

// POST /api/upload — multipart/form-data với field "file"
router.post('/', uploadFile, async (req, res, next) => {
  try {
    if (!req.file) {
      return fail(res, {
        message: 'Vui lòng đính kèm file qua field "file"',
        statusCode: 400,
      });
    }

    const rawFolder = String(req.query.folder || req.body?.folder || 'general').trim().toLowerCase();
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'general';
    const url = await uploadToR2(req.file.buffer, req.file.mimetype, folder);

    return success(res, {
      data: { url },
      message: 'Upload file thành công',
      statusCode: 201,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
