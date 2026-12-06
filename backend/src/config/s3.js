const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { getConfig } = require('./env');

let s3Client;

function getS3Client() {
  if (!s3Client) {
    const { aws } = getConfig();
    s3Client = new S3Client({ region: aws.region });
  }
  return s3Client;
}

async function createPresignedUploadUrl(key, contentType, expiresIn = 300) {
  const { aws } = getConfig();
  if (!aws.assetsBucket) {
    throw new Error('S3_ASSETS_BUCKET is not configured');
  }
  const cmd = new PutObjectCommand({
    Bucket: aws.assetsBucket,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(getS3Client(), cmd, { expiresIn });
  return { uploadUrl, key, bucket: aws.assetsBucket, expiresIn };
}

async function createPresignedDownloadUrl(key, expiresIn = 900) {
  const { aws } = getConfig();
  if (!aws.assetsBucket || !key) return null;
  const cmd = new GetObjectCommand({
    Bucket: aws.assetsBucket,
    Key: key,
  });
  return getSignedUrl(getS3Client(), cmd, { expiresIn });
}

async function deleteS3Object(key) {
  const { aws } = getConfig();
  if (!aws.assetsBucket || !key) return;
  await getS3Client().send(
    new DeleteObjectCommand({
      Bucket: aws.assetsBucket,
      Key: key,
    })
  );
}

module.exports = {
  getS3Client,
  createPresignedUploadUrl,
  createPresignedDownloadUrl,
  deleteS3Object,
};
