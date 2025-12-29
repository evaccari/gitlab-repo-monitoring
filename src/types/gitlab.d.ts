import type { MemberSchema } from '@gitbeaker/rest'

export interface DetectedItem {
  name: string
  responsible: GitlabMember
  url: string
}

export type GitlabMember = Pick<MemberSchema, 'name'> & Partial<Pick<MemberSchema, 'username'>>
