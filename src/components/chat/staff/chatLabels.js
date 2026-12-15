import { chatRole } from '../../../features/chat/chatApi'

const ROLE_BN = {
  admin: 'অ্যাডমিন',
  moderator: 'মডারেটর',
  employee: 'স্টাফ',
  author: 'লেখক',
  user: 'পাঠক',
  guest: 'ভিজিটর',
}

export function roleLabelBn(rawRole) {
  return ROLE_BN[chatRole(rawRole)] || 'ভিজিটর'
}
