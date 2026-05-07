const { v2: cloudinary } = require('cloudinary');
const config = require('../config');

let configured = false;

function ensureConfigured() {
  if (configured) return true;
  if (!config.cloudinaryCloudName || !config.cloudinaryApiKey || !config.cloudinaryApiSecret) {
    return false;
  }
  cloudinary.config({
    cloud_name: config.cloudinaryCloudName,
    api_key: config.cloudinaryApiKey,
    api_secret: config.cloudinaryApiSecret,
    secure: true,
  });
  configured = true;
  return true;
}

function isCloudinaryConfigured() {
  return Boolean(config.cloudinaryCloudName && config.cloudinaryApiKey && config.cloudinaryApiSecret);
}

async function uploadProfileImage({ dataUrl, publicId }) {
  if (!ensureConfigured()) {
    const err = new Error('Cloudinary is not configured');
    err.statusCode = 503;
    throw err;
  }

  const folder = config.cloudinaryFolder || 'gympoint/profiles';
  const uploadOptions = {
    folder,
    public_id: publicId,
    overwrite: true,
    resource_type: 'image',
    transformation: [
      { width: 512, height: 512, crop: 'fill', gravity: 'face', quality: 'auto', fetch_format: 'auto' },
    ],
  };

  const result = await cloudinary.uploader.upload(dataUrl, uploadOptions);
  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

async function uploadGymBusinessPhoto({ dataUrl, publicId }) {
  if (!ensureConfigured()) {
    const err = new Error('Cloudinary is not configured');
    err.statusCode = 503;
    throw err;
  }

  const folder = (config.cloudinaryFolder || 'gympoint/profiles').replace(/\/+$/, '') + '/gyms';
  const uploadOptions = {
    folder,
    public_id: publicId,
    overwrite: true,
    resource_type: 'image',
    transformation: [{ width: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
  };

  const result = await cloudinary.uploader.upload(dataUrl, uploadOptions);
  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

async function uploadGymLogo({ dataUrl, publicId }) {
  if (!ensureConfigured()) {
    const err = new Error('Cloudinary is not configured');
    err.statusCode = 503;
    throw err;
  }

  const folder = (config.cloudinaryFolder || 'gympoint/profiles').replace(/\/+$/, '') + '/gyms/logos';
  const uploadOptions = {
    folder,
    public_id: publicId,
    overwrite: true,
    resource_type: 'image',
    transformation: [{ width: 512, height: 512, crop: 'fill', gravity: 'auto', quality: 'auto', fetch_format: 'auto' }],
  };

  const result = await cloudinary.uploader.upload(dataUrl, uploadOptions);
  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

module.exports = {
  isCloudinaryConfigured,
  uploadProfileImage,
  uploadGymBusinessPhoto,
  uploadGymLogo,
};
