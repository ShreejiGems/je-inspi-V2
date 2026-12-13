import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { Request } from 'express';
import { RESOURCE_TYPE, UploadFileDto } from './dto/upload.dto';

// Production starts in backend/. Temporary uploads live outside the public directory.
const directory = resolve('../.local/media');
const maxBytes = 50 * 1024 * 1024;

function objectName(file: UploadFileDto) {
  if (!Object.values(RESOURCE_TYPE).includes(file.resourceType)) throw new BadRequestException('Invalid resource type');
  const digest = createHash('sha256').update(file.resourceType + '/' + file.fileName).digest('hex');
  const extension = file.fileName.match(/\.[a-z0-9]{1,12}$/i)?.[0].toLowerCase() || '';
  return digest + extension;
}

function signature(name: string, expires: string) {
  return createHmac('sha256', process.env.JWT_SECRET).update('media-put/' + name + '/' + expires).digest();
}

export function localUrls(file: UploadFileDto) {
  const name = objectName(file);
  const expires = String(Date.now() + 3600000);
  return {
    preSignedUrl: '/api/upload/local/' + name + '?expires=' + expires + '&sig=' + signature(name, expires).toString('hex'),
    outPutUrl: new URL(name + '/' + encodeURIComponent(file.fileName), process.env.LOCAL_MEDIA_ORIGIN).href,
  };
}

export async function storeLocal(name: string, expires: string, sig: string, request: Request) {
  if (!process.env.LOCAL_MEDIA_ORIGIN) throw new NotFoundException();
  if (!/^[a-f0-9]{64}(\.[a-z0-9]{1,12})?$/.test(name) || !/^\d{13}$/.test(expires) ||
      Number(expires) < Date.now() || !/^[a-f0-9]{64}$/.test(sig) ||
      !timingSafeEqual(signature(name, expires), Buffer.from(sig, 'hex'))) throw new ForbiddenException();

  await mkdir(resolve(directory, 'public'), { recursive: true });
  const temp = resolve(directory, randomUUID());
  let bytes = 0;
  const limit = new Transform({
    transform(chunk, encoding, callback) {
      bytes += chunk.length;
      if (bytes > maxBytes) return callback(new BadRequestException('File exceeds 50 MiB'));
      callback(null, chunk);
    },
  });
  try {
    await pipeline(request, limit, createWriteStream(temp, { flags: 'wx' }));
    await rename(temp, resolve(directory, 'public', name));
  } finally {
    await rm(temp, { force: true });
  }
}

export async function deleteLocal(file: UploadFileDto) {
  await rm(resolve(directory, 'public', objectName(file)), { force: true });
  return {};
}
