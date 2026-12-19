import { apiRequest } from '../../services/apiClient'

export function getUploadedFileUrl(response) {
  const data = response?.data || response
  const url =
    data?.url ||
    data?.secureUrl ||
    data?.secure_url ||
    data?.imageUrl ||
    data?.fileUrl
  if (typeof url !== 'string' || !url.trim()) {
    throw new Error('The upload response did not include a file URL.')
  }
  return url
}

function uploadFile(endpoint, file) {
  if (typeof File === 'undefined' || !(file instanceof File)) {
    throw new Error('A file is required for upload.')
  }
  const body = new FormData()
  body.append('file', file)
  return apiRequest(endpoint, { method: 'POST', body })
}

export const uploadsApi = {
  createSignature({ type, format }) {
    return apiRequest('/uploads/signature', {
      method: 'POST',
      body: { type, format },
    })
  },

  confirmUpload(ticket) {
    return apiRequest('/uploads/confirm', {
      method: 'POST',
      body: { ticket },
    })
  },

  uploadImage(file) {
    return uploadFile('/uploads/image', file)
  },

  uploadPdf(file) {
    return uploadFile('/uploads/pdf', file)
  },

  uploadManuscript(file) {
    return uploadFile('/uploads/manuscript', file)
  },
}

export default uploadsApi
