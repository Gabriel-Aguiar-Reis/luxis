import { BadRequestException, Injectable } from '@nestjs/common'
import { AppConfigService } from '@/shared/config/app-config.service'
import { v2 as cloudinary } from 'cloudinary'
import { Readable } from 'stream'
import { UploadedFile } from '@/shared/types/uploaded-file'

@Injectable()
export class CloudinaryService {
  async generateUploadSignature(folder: string = 'products-models-images') {
    const timestamp = Math.floor(Date.now() / 1000)
    const expiresAt = timestamp + 300
    const paramsToSign = {
      timestamp,
      folder
    }
    const secret = this.configService.getCloudinaryApiSecret() || ''
    const signature = cloudinary.utils.api_sign_request(paramsToSign, secret)
    return {
      timestamp,
      folder,
      signature,
      expiresAt,
      apiKey: this.configService.getCloudinaryApiKey(),
      cloudName: this.configService.getCloudinaryCloudName()
    }
  }
  constructor(private configService: AppConfigService) {
    cloudinary.config({
      cloud_name: this.configService.getCloudinaryCloudName(),
      api_key: this.configService.getCloudinaryApiKey(),
      api_secret: this.configService.getCloudinaryApiSecret(),
      // Dev/mocks: redireciona uploads/destroy para um servidor simulado
      ...(this.configService.getCloudinaryUploadPrefix()
        ? { upload_prefix: this.configService.getCloudinaryUploadPrefix() }
        : {})
    })
  }

  async uploadImage(
    file: string | UploadedFile,
    folder: string = 'products-models-images'
  ): Promise<string> {
    // If the caller already provided a remote URL (direct upload), return it unchanged
    if (typeof file === 'string' && /^https?:\/\//i.test(file)) {
      return Promise.resolve(file)
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [
            { width: 500, height: 500, crop: 'fill' },
            { quality: 'auto:good' },
            { fetch_format: 'auto' },
            { compression: 'auto' },
            { strip: true }
          ]
        },
        (error, result) => {
          if (error) {
            reject(error)
          } else if (result?.secure_url) {
            resolve(result.secure_url)
          } else {
            reject(new BadRequestException('Failed to upload image'))
          }
        }
      )

      if (typeof file === 'string') {
        // Base64 string
        const buffer = Buffer.from(file, 'base64')
        Readable.from(buffer).pipe(uploadStream)
      } else if (file && file.buffer) {
        Readable.from(file.buffer).pipe(uploadStream)
      } else if (file && file.stream) {
        ;(file.stream as NodeJS.ReadableStream).pipe(uploadStream)
      } else {
        reject(new BadRequestException('Invalid file input'))
      }
    })
  }

  async deleteImage(publicId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.destroy(publicId, (error, result) => {
        if (error) {
          reject(error)
        } else {
          resolve()
        }
      })
    })
  }
}
