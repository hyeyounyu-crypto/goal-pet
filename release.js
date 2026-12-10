// 사용법: npm run release -- "이번에 바꾼 내용"
// 하는 일: 변경사항 커밋 → 버전 +0.0.1 (태그 생성) → GitHub로 push → GitHub가 설치 파일 빌드해서 Releases에 올려줘요
const { execSync } = require('child_process');
const run = (c) => { console.log('> ' + c); execSync(c, { stdio: 'inherit' }); };
const msg = (process.argv.slice(2).join(' ') || '업데이트').replace(/"/g, '');
run('git add -A');
try { execSync('git diff --cached --quiet'); console.log('(커밋할 변경 없음)'); } catch { run(`git commit -m "${msg}"`); }
run(`npm version patch -m "v%s: ${msg}"`);     // package.json 버전 올리고 v1.0.x 태그 생성
run('git push --follow-tags');
console.log('\n완료! GitHub 저장소의 Actions 탭에서 빌드가 돌아가는 걸 볼 수 있어요.');
