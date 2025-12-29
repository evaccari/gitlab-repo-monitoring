import type { BranchSchema, Camelize, CreateIssueOptions, IssueSchema, MemberSchema, ProjectSchema } from '@gitbeaker/rest'
import type { DetectedItem, GitlabMember } from '~/types'
import process from 'node:process'
import { Gitlab } from '@gitbeaker/rest'
import { isString } from '~/typeguard'

class Monitoring {
  static #USERNAME = '<username>'

  #api: InstanceType<typeof Gitlab>
  #project?: ProjectSchema | Camelize<ProjectSchema>

  constructor(host: string, token: string) {
    this.#api = new Gitlab({ host, token })
  }

  async execute(projectId: number) {
    this.#project = await this.#api.Projects.show(projectId)
    if (!this.#project)
      return
    await this.#closeReport(this.#project.id)
    if (typeof this.#project.web_url !== 'string')
      return
    const report = await this.#generateReport(this.#project.id, this.#project.web_url)
    await this.#saveReport(this.#project.id, report)
  }

  async #closeReport(projectId: number) {
    const isReport = (issue: IssueSchema | Camelize<IssueSchema>) => issue.author.username === Monitoring.#USERNAME && /^Monitoring \(\w+\s\d{4}\)$/.test(issue.title)
    const issues = await this.#api.Issues.all({
      projectId,
      scope: 'all',
      state: 'opened',
    })
    const reports = issues.filter(isReport)

    for (const report of reports) {
      await this.#api.Issues.edit(projectId, report.iid, { stateEvent: 'close' })
    }
  }

  async #generateReport(projectId: number, projectWebUrl: string): Promise<CreateIssueOptions> {
    const detectedItems: DetectedItem[] = [
      ...await this.#getBranches(projectId, projectWebUrl),
      ...await this.#getIssues(projectId),
    ]

    const userLines = detectedItems.reduce((sections: Record<string, string[]>, item) => {
      const user = item.responsible.name
      if (!sections[user]) {
        const userTitle = `### ${user}${item.responsible.username ? ` (@${item.responsible.username})` : ''}`
        sections[user] = ['', userTitle]
      }
      sections[user].push(`- [${item.name}](${item.url})`)
      return sections
    }, {})

    const beginLines = `Hi everyone,

this issue is created automatically each month in order to help you to detect your branches and issues alive for more than one month.  
This is your responsibility to keep a clean working environment: please delete them if they are no longer useful.`

    return {
      description: [beginLines, ...Object.values(userLines).sort().flat()].join('\n'),
    }
  }

  async #getBranches(projectId: number, projectWebUrl: string): Promise<DetectedItem[]> {
    const branches = await this.#api.Branches.all(projectId)
    const members = await this.#api.ProjectMembers.all(projectId, {
      includeInherited: true,
    })

    const date = new Date()
    date.setDate(date.getDate() - 30)

    const filterMethod = (branch: BranchSchema | Camelize<BranchSchema>) => !branch.protected && (!isString(branch.commit.authored_date) || new Date(branch.commit.authored_date) <= date)
    const mapMethod = (branch: BranchSchema | Camelize<BranchSchema>, members: (MemberSchema | Camelize<MemberSchema>)[]): DetectedItem => {
      if (!isString(branch.commit.author_name))
        throw new Error('Gitlab issue')

      const isSameGitlabName = (name1: string, name2: string) => {
        const regex = new RegExp(String.fromCharCode(160), 'g')
        return name1.replace(regex, ' ') === name2.replace(regex, ' ')
      }
      const responsible: GitlabMember = { name: branch.commit.author_name }
      const member = members.find(member =>
        isString(branch.commit.author_name) && isSameGitlabName(member.name, branch.commit.author_name))

      if (member) {
        responsible.username = member.username
      }

      return {
        name: branch.name,
        responsible,
        url: `${projectWebUrl}/-/tree/${branch.name}`,
      }
    }

    return branches.filter(filterMethod).map(branch => mapMethod(branch, members))
  }

  async #getIssues(projectId: number): Promise<DetectedItem[]> {
    const issues = await this.#api.Issues.all({
      projectId,
      scope: 'all',
      state: 'opened',
    })

    const date = new Date()
    date.setDate(date.getDate() - 30)

    const filterMethod = (issue: IssueSchema | Camelize<IssueSchema>) => issue.author.username !== Monitoring.#USERNAME && isString(issue.created_at) && new Date(issue.created_at) <= date
    const mapMethod = (issue: IssueSchema | Camelize<IssueSchema>): DetectedItem => {
      const responsible = issue.assignees && issue.assignees.length > 0 ? issue.assignees[0] : issue.author

      if (!isString(issue.web_url))
        throw new Error('Gitlab issue')

      return {
        responsible: {
          name: responsible.name,
          username: responsible.username,
        },
        name: issue.title,
        url: issue.web_url,
      }
    }

    return issues.filter(filterMethod).map(mapMethod)
  }

  #saveReport(projectId: number, report: CreateIssueOptions) {
    const title = `Monitoring (${new Date().toLocaleDateString('en', { month: 'long', year: 'numeric' })})`
    return this.#api.Issues.create(projectId, title, report)
  }
}

async function main(args: string[]) {
  if (args.length !== 5) {
    console.error('invalid number of arguments')
    return
  }

  const host = args[2] // https://gitlab.com
  const token = args[3] // <personal_access_token>
  const projectId = Number(args[4]) // 229

  const monitoring = new Monitoring(host, token)
  await monitoring.execute(projectId)
}

main(process.argv)
