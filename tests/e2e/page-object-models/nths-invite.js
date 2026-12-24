export class NTHSInvitePage {
  page

  constructor(page) {
    this.page = page
    this.confirmAccountButton = page.getByTestId('button-confirm-account')
    this.codeOfConductCheckbox = page.getByTestId('checkbox-code-of-conduct')
    this.goToChapterHQButton = page.getByTestId('button-go-to-chapter-hq')
  }

  async goto(inviteCode) {
    await this.page.goto(`/join-team/${inviteCode}`)
  }
}
