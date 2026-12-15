// Explicit operator command only; never called by dev-server, tests or CI.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const spec = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'operations', 'backlog.json'), 'utf8'));
if (spec.repository !== 'intech-digital/quan-ly-kinh-doanh') throw new Error('Unexpected repository');
const gh = process.env.GH_PATH || 'gh';
const call = args => execFileSync(gh, args, { encoding: 'utf8', cwd: root, maxBuffer: 10 * 1024 * 1024 });
const json = args => JSON.parse(call(args));
const repo = json(['repo', 'view', spec.repository, '--json', 'nameWithOwner,isPrivate,viewerPermission']);
if (repo.nameWithOwner !== spec.repository || !repo.isPrivate || repo.viewerPermission !== 'ADMIN') throw new Error('Private organization repository with admin permission is required');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'intech-backlog-'));
function post(endpoint, payload) {
  const file = path.join(temp, 'payload.json');
  fs.writeFileSync(file, JSON.stringify(payload));
  return json(['api', '--method', 'POST', endpoint, '--input', file]);
}
const endpoint = 'repos/' + spec.repository;
const pages = p => json(['api', p, '--paginate', '--slurp']).flat();
try {
  const labels = pages(endpoint + '/labels?per_page=100');
  for (const l of spec.labels) if (!labels.some(x => x.name === l.name)) post(endpoint + '/labels', l);
  const milestones = pages(endpoint + '/milestones?state=all&per_page=100');
  for (const title of spec.milestones) if (!milestones.some(x => x.title === title)) milestones.push(post(endpoint + '/milestones', { title, description: 'Theo kế hoạch tiếp quản và phát triển INTECH; chưa tự đánh dấu hoàn thành.' }));
  const existing = pages(endpoint + '/issues?state=all&per_page=100').filter(x => !x.pull_request);
  const results = [];
  for (const item of spec.issues) {
    let issue = existing.find(x => x.title === item.title);
    if (!issue) {
      const milestone = milestones.find(x => x.title === spec.milestones[item.milestone]);
      const body = [`## Mục tiêu\n\n${item.objective}`, `## Phạm vi\n\n${item.scope}`, `## Checklist\n\n${item.checklist.map(x => '- [ ] ' + x).join('\n')}`, `## Tiêu chí hoàn thành\n\n${item.acceptance}`, `## Ưu tiên và kiểm chứng\n\n**${item.priority}**. Chưa hoàn thành; chỉ đóng khi có bằng chứng. Dùng dữ liệu giả, không ghi secret hoặc dữ liệu Production vào Issue.`].join('\n\n');
      const bodyFile = path.join(temp, 'issue.md');
      fs.writeFileSync(bodyFile, body);
      const args = ['issue', 'create', '--repo', spec.repository, '--title', item.title, '--body-file', bodyFile, '--milestone', milestone.title];
      for (const label of ['priority:' + item.priority, ...item.labels]) args.push('--label', label);
      const url = call(args).trim();
      issue = { title: item.title, html_url: url, number: Number(url.split('/').pop()), state: 'open' };
      existing.push(issue);
    }
    results.push({ ...issue, priority: item.priority, phase: spec.milestones[item.milestone] });
    console.log('#' + issue.number + ' ' + item.title);
  }
  const markdown = [
    '# Backlog tiếp quản và phân tích', '',
    'Đối chiếu theo title với Issue/Milestone đã có trước khi tạo, không tạo trùng. Manifest: `backlog.json`; chạy lại bằng `node scripts/sync-github-backlog.js` khi có GitHub CLI và quyền phù hợp. Không chạy script trong CI.', '',
    '## Milestone', '', ...milestones.filter(x => spec.milestones.includes(x.title)).map(x => '- [' + x.title + '](' + x.html_url + ')'), '',
    '## Issue', '', '| Issue | Ưu tiên | Milestone | Trạng thái khi đồng bộ |', '|---|---|---|---|',
    ...results.map(x => `| [#${x.number} ${x.title}](${x.html_url}) | ${x.priority} | ${x.phase} | ${x.state} |`), '',
    '## Label', '', ...spec.labels.map(x => '- `' + x.name + '`: ' + x.description), '',
    'Các Issue có mục tiêu, phạm vi, checklist, tiêu chí hoàn thành và ưu tiên; chưa đóng tự động. Hai việc bổ sung từ audit là Nodemailer và xác thực cron. Không áp dụng thay đổi chính sách cấp Organization.', '',
  ].join('\n');
  fs.writeFileSync(path.join(root, 'docs', 'operations', 'BACKLOG.md'), markdown);
} finally {
  const rel = path.relative(fs.realpathSync(os.tmpdir()), fs.realpathSync(temp));
  if (!rel.startsWith('intech-backlog-') || rel.includes(path.sep)) throw new Error('Unsafe cleanup target');
  fs.rmSync(temp, { recursive: true });
}
