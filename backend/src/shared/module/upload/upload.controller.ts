import { Controller, UseGuards, Get, Delete, Query, Put, Param, Req } from '@nestjs/common';
import { Request } from 'express';
import { storeLocal } from './local-media';
import { UploadService } from './upload.service';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UploadFileDto } from './dto/upload.dto';
import { JwtAuthGuard } from 'src/modules/client/auth/guards/jwt.guard';
import { AdminMutationGuard } from 'src/shared/guards/admin-mutation.guard';

@ApiTags('Upload file to AWS S3')
@Controller('upload')
// @ApiBearerAuth()
// @UseGuards(JwtAuthGuard, AdminMutationGuard)
export class UploadController {
  constructor(private uploadService: UploadService) {}

  @Put('local/:name')
  async uploadLocal(@Param('name') name: string, @Query('expires') expires: string,
    @Query('sig') sig: string, @Req() request: Request) {
    await storeLocal(name, expires, sig, request);
  }

  @Get('presinged-url')
  @ApiOperation({ summary: 'Get presinged url for upload file to s3 bucket' })
  async getPreSignedUrl(@Query() uploadFileDto: UploadFileDto) {
    return await this.uploadService.getPreSignedUrl({
      uploadFileDto,
    });
  }

  @ApiOperation({ summary: 'Delete file from s3 bucket' })
  @Delete('delete-file')
  async deleteFile(@Query() uploadFileDto: UploadFileDto) {
    return this.uploadService.removeFileFromS3({
      uploadFileDto,
    });
  }
}
