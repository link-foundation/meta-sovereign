import { payFixtureHtml, vacancyPayFixtureHtml } from './forms-pay-fixture.mjs';
import { salaryOptionHtml } from './salary-option-fixture.mjs';
import { formQuestionnaireHtml } from './form-questionnaire-fixture.mjs';
import { questionnaireLearningHtml } from './forms-questionnaire-learning-fixture.mjs';
import { assignmentFixtureHtml } from './forms-assignment-fixture.mjs';
import {
  assignmentSectionHtml,
  linkedTaskSection,
} from './form-assignment-section-fixture.mjs';
import {
  assignmentSourceHtml,
  assignmentSourceMarkdown,
} from './assignment-source-fixture.mjs';
import {
  assignmentPdfFixture,
  assignmentPdfLinkFixture,
  assignmentScanFixture,
} from './assignment-pdf-fixture.mjs';
import {
  readAssignmentImageFixture,
  readAssignmentGifFixture,
  readAssignmentWebpFixture,
  readAssignmentPhotoFixture,
  readAssignmentRussianImageFixture,
} from './assignment-image-fixture.mjs';
import {
  assignmentDocxFixture,
  assignmentDocxLinkFixture,
  DOCX_TYPE,
} from './assignment-docx-fixture.mjs';
import { captchaFixtureHtml } from './forms-captcha-fixture.mjs';
import { matchingFixtureHtml } from './question-matching-fixture.mjs';
import {
  automaticFixtureHtml,
  automaticChildHtml,
} from './forms-automatic-fixture.mjs';
import { createServer } from 'node:http';
import { modelFixtureHtml } from './forms-model-fixture.mjs';
import { linksFixtureHtml } from './forms-links-fixture.mjs';
import { timezoneFixtureHtml } from './forms-timezone-fixture.mjs';
import { subjectFixtureHtml } from './forms-subject-fixture.mjs';
import { learningFixtureHtml } from './forms-learning-fixture.mjs';
import {
  monitorFixtureHtml,
  monitorChildHtml,
} from './forms-monitor-fixture.mjs';
import { uploadFixtureHtml, uploadChildHtml } from './forms-resume-fixture.mjs';
import { prefillFixtureHtml } from './forms-prefill-fixture.mjs';
import { radioFixtureHtml, radioChildHtml } from './forms-radio-fixture.mjs';
import { customFixtureHtml, customChildHtml } from './forms-custom-fixture.mjs';
import {
  choicesFixtureHtml,
  choicesChildHtml,
} from './forms-choices-fixture.mjs';

const frameHtml = `<!doctype html><html lang="en"><title>Embedded questionnaire</title>
<label for="city">City and time zone</label><input id="city" value="Nha Trang, UTC+7">
<div role="radiogroup" aria-labelledby="remote-question"><h2 id="remote-question">Work arrangement</h2>
<div role="radio" tabindex="0" aria-label="Remote" aria-checked="true">Remote</div>
<div role="radio" tabindex="0" aria-label="Office" aria-checked="false">Office</div></div>
<script>globalThis.events=[];for(const name of ['input','change','click','submit'])document.addEventListener(name,e=>events.push(name));</script>`;

const simplePages = {
  '/salary-options': salaryOptionHtml,
  '/questionnaire-learning': questionnaireLearningHtml,
  '/questionnaire': formQuestionnaireHtml,
  '/instructions': assignmentSourceHtml,
  '/markdown-instructions': assignmentSourceMarkdown,
  '/assignment-section': assignmentSectionHtml(),
  '/assignment-linked-graph': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/graph-root')
  ),
  '/graph-root': assignmentSourceHtml.replace(
    '</main>',
    '<p><a href="/graph-appendix">Assignment instructions appendix</a></p>' +
      '<p><a href="/graph-unselected">Task instructions example</a></p>' +
      '<p hidden><a href="/graph-hidden">Task instructions hidden</a></p></main>'
  ),
  '/graph-appendix':
    '<!doctype html><title>Audit appendix</title><main><h1>Audit appendix</h1><p>Include a weekly audit ledger.</p>' +
    '<p><a href="/graph-detail">Task instructions for the audit</a></p></main>',
  '/graph-detail':
    '<!doctype html><title>Audit schedule</title><main><h1>Audit schedule</h1><p>Schedule verification for Friday.</p></main>',
  '/assignment-linked-markdown': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/markdown-source-redirect')
  ),
  '/assignment-linked-pdf-links': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/pdf-links-redirect')
  ),
  '/assignment-linked-pdf': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/pdf-source-redirect')
  ),
  '/assignment-linked-attachment': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/attachment-source-redirect')
  ),
  '/assignment-linked-docx-links': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/docx-links-redirect')
  ),
  '/assignment-linked-docx': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/docx-source-redirect')
  ),
  '/assignment-linked-image': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/image-source-redirect')
  ),
  '/assignment-linked-russian-image': assignmentSectionHtml(
    linkedTaskSection.replace(
      '/source-redirect',
      '/russian-image-source-redirect'
    )
  ),
  '/assignment-linked-photo': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/photo-source-redirect')
  ),
  '/assignment-linked-webp': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/webp-source-redirect')
  ),
  '/assignment-linked-gif': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/gif-source-redirect')
  ),
  '/assignment-linked-word-image': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/word-image-source-redirect')
  ),
  '/assignment-linked-scan': assignmentSectionHtml(
    linkedTaskSection.replace('/source-redirect', '/scan-source-redirect')
  ),
  '/assignment-linked': assignmentSectionHtml(linkedTaskSection),
  '/assignment': assignmentFixtureHtml,
  '/captcha': captchaFixtureHtml,
  '/matching': matchingFixtureHtml,
  '/vacancy-pay': vacancyPayFixtureHtml,
  '/pay': payFixtureHtml,
  '/subjects': subjectFixtureHtml,
  '/timezone': timezoneFixtureHtml,
  '/links': linksFixtureHtml,
  '/model': modelFixtureHtml,
};
const assignmentRedirects = new Map([
  ['/assignment-chat-link', '/assignment?from=chat'],
  ['/vacancy-pay-chat-link', '/vacancy-pay?from=chat'],
  ['/source-redirect', '/instructions'],
  ['/markdown-source-redirect', '/markdown-instructions'],
  ['/pdf-source-redirect', '/pdf-instructions'],
  ['/pdf-links-redirect', '/pdf-instructions-linked'],
  ['/pdf-empty-redirect', '/pdf-instructions-empty'],
  ['/attachment-source-redirect', '/attachment-instructions'],
  ['/attachment-invalid-redirect', '/attachment-instructions-invalid'],
  ['/docx-source-redirect', '/docx-instructions'],
  ['/docx-links-redirect', '/docx-instructions-linked'],
  ['/docx-invalid-redirect', '/docx-instructions-invalid'],
  ['/image-source-redirect', '/image-instructions.png'],
  ['/russian-image-source-redirect', '/russian-image-instructions.png'],
  ['/photo-source-redirect', '/photo-instructions.jpg'],
  ['/webp-source-redirect', '/webp-instructions.webp'],
  ['/gif-source-redirect', '/gif-instructions.gif'],
  ['/word-image-source-redirect', '/word-image-instructions.docx'],
  ['/scan-source-redirect', '/scan-instructions.pdf'],
]);
const pdf = assignmentPdfFixture();
const linkedPdf = assignmentPdfLinkFixture('/graph-appendix#instructions');
const unreadablePdf = assignmentPdfFixture(['Visible instructions.', '']);
const pdfDocuments = new Map([
  ['/pdf-instructions-linked', linkedPdf],
  ['/pdf-instructions-empty', unreadablePdf],
]);
const servePdf = (req, res) => {
  if (!req.headers.cookie?.includes('assignment-fixture=owner')) {
    res.writeHead(403).end('Sign in');
    return;
  }
  const data = pdfDocuments.get(req.url) ?? pdf;
  res
    .writeHead(200, {
      'content-type': 'application/pdf',
      'content-disposition': 'attachment; filename="instructions.pdf"',
      'content-length': data.length,
    })
    .end(data);
};
const serveTextAttachment = (req, res) => {
  if (!req.headers.cookie?.includes('assignment-fixture=owner')) {
    res.writeHead(403).end('Sign in');
    return;
  }
  const data = req.url.endsWith('-invalid')
    ? Buffer.from([255, 254, 0, 0])
    : Buffer.from(assignmentSourceMarkdown);
  res
    .writeHead(200, {
      'content-type': 'text/markdown; charset=utf-8',
      'content-disposition': 'attachment; filename="instructions.md"',
      'content-length': data.length,
    })
    .end(data);
};
const docx = assignmentDocxFixture();
const unreadableDocx = assignmentDocxFixture(
  '<w:p><w:r><w:drawing/></w:r></w:p>'
);
const serveDocx = (req, res) => {
  if (!req.headers.cookie?.includes('assignment-fixture=owner')) {
    res.writeHead(403).end('Sign in');
    return;
  }
  const data = req.url.endsWith('-invalid') ? unreadableDocx : docx;
  const { port } = req.socket.address();
  const linked = req.url.endsWith('-linked');
  const document = linked
    ? assignmentDocxLinkFixture(`http://127.0.0.1:${port}/graph-detail`)
    : data;
  res
    .writeHead(200, {
      'content-type': DOCX_TYPE,
      'content-disposition': 'attachment; filename="instructions.docx"',
      'content-length': document.length,
    })
    .end(document);
};
const formsFixtureMediaType = (url) =>
  url.startsWith('/markdown-instructions')
    ? 'text/markdown; charset=utf-8'
    : 'text/html';

const serveAssignmentDocument = (req, res, images) => {
  const redirect = assignmentRedirects.get(req.url.split('?')[0]);
  if (redirect) {
    if (
      images.has(redirect) ||
      /^\/(?:pdf|attachment|docx)-instructions/u.test(redirect)
    ) {
      res.setHeader('set-cookie', 'assignment-fixture=owner; HttpOnly; Path=/');
    }
    res.writeHead(302, { location: redirect }).end();
    return true;
  }
  if (req.url.startsWith('/pdf-instructions')) {
    servePdf(req, res);
    return true;
  }
  if (req.url.startsWith('/attachment-instructions')) {
    serveTextAttachment(req, res);
    return true;
  }
  if (req.url.startsWith('/docx-instructions')) {
    serveDocx(req, res);
    return true;
  }
  const image = images.get(req.url);
  if (image?.bytes) {
    if (!req.headers.cookie?.includes('assignment-fixture=owner')) {
      res.writeHead(403).end('Sign in');
    } else {
      res
        .writeHead(200, {
          'content-type': image.type,
          'content-length': image.bytes.length,
          'cache-control': 'no-store',
          ...(image.type === 'application/pdf' && {
            'content-disposition': 'attachment; filename="instructions.pdf"',
          }),
          ...(image.type === DOCX_TYPE && {
            'content-disposition': 'attachment; filename="instructions.docx"',
          }),
        })
        .end(image.bytes);
    }
    return true;
  }
  return false;
};

export const startFormsFixture = async () => {
  const requests = [];
  const photo = await readAssignmentPhotoFixture();
  const images = new Map([
    [
      '/image-instructions.png',
      {
        type: 'image/png',
        bytes: await readAssignmentImageFixture(),
      },
    ],
    [
      '/photo-instructions.jpg',
      {
        type: 'image/jpeg',
        bytes: photo,
      },
    ],
    [
      '/russian-image-instructions.png',
      { type: 'image/png', bytes: await readAssignmentRussianImageFixture() },
    ],
    [
      '/webp-instructions.webp',
      { type: 'image/webp', bytes: await readAssignmentWebpFixture() },
    ],
    [
      '/gif-instructions.gif',
      { type: 'image/gif', bytes: await readAssignmentGifFixture() },
    ],
    ['/word-image-instructions.docx', { type: DOCX_TYPE, bytes: null }],
    [
      '/scan-instructions.pdf',
      { type: 'application/pdf', bytes: assignmentScanFixture(photo) },
    ],
  ]);
  let submits = 0;
  const child = createServer((req, res) => {
    requests.push({ server: 'child', method: req.method, url: req.url });
    res.setHeader('content-type', 'text/html');
    if (req.url.startsWith('/automatic')) {
      res.end(automaticChildHtml);
      return;
    }
    if (req.url.startsWith('/monitor')) {
      res.end(monitorChildHtml(req.url.includes('hidden')));
      return;
    }
    if (req.url.startsWith('/upload')) {
      res.end(uploadChildHtml);
      return;
    }
    if (req.url.startsWith('/choices')) {
      res.end(choicesChildHtml);
      return;
    }
    if (req.url.startsWith('/custom')) {
      res.end(customChildHtml);
      return;
    }
    if (req.url.startsWith('/radio')) {
      res.end(radioChildHtml);
      return;
    }
    res.end(
      req.url.startsWith('/prefill')
        ? frameHtml.replace('value="Nha Trang, UTC+7"', 'value=""')
        : frameHtml
    );
  });
  await new Promise((resolve) => child.listen(0, '127.0.0.1', resolve));
  const childBase = `http://127.0.0.1:${child.address().port}`;
  const main = createServer((req, res) => {
    requests.push({ server: 'main', method: req.method, url: req.url });
    if (req.method !== 'GET') {
      submits++;
    }
    res.setHeader('content-type', formsFixtureMediaType(req.url));
    if (serveAssignmentDocument(req, res, images)) {
      return;
    }
    if (req.url.startsWith('/automatic')) {
      res.end(
        automaticFixtureHtml(
          childBase,
          new URL(req.url, 'http://fixture.test').searchParams.get('page') ===
            '2'
        )
      );
      return;
    }
    const simple = Object.entries(simplePages).find(([path]) =>
      req.url.startsWith(path)
    );
    if (simple) {
      res.end(simple[1]);
      return;
    }
    if (req.url.startsWith('/learning')) {
      res.end(
        learningFixtureHtml(
          new URL(req.url, 'http://fixture.test').searchParams.get('page') ===
            '2'
        )
      );
      return;
    }
    if (req.url.startsWith('/monitor')) {
      res.end(
        monitorFixtureHtml(
          childBase,
          new URL(req.url, 'http://fixture.test').searchParams.get('page') ===
            '2'
        )
      );
      return;
    }
    if (req.url.startsWith('/upload')) {
      res.end(uploadFixtureHtml(childBase));
      return;
    }
    if (req.url.startsWith('/choices')) {
      res.end(choicesFixtureHtml(childBase));
      return;
    }
    if (req.url.startsWith('/radio')) {
      res.end(radioFixtureHtml(childBase));
      return;
    }
    if (req.url.startsWith('/custom')) {
      res.end(customFixtureHtml(childBase));
      return;
    }
    if (req.url.startsWith('/prefill')) {
      res.end(prefillFixtureHtml(childBase));
      return;
    }
    res.end(`<!doctype html><html lang="en"><title>Application questionnaire</title>
<style>body{font:16px system-ui;max-width:640px;margin:24px}label,input,textarea,select{display:block;margin:8px 0}iframe{width:100%;height:240px}</style>
<form action="/submit" method="post">
<label for="name">Full name</label><input id="name" name="fullName" required value="Owner's current answer">
<label>Email <input type="email" name="email" value="owner@example.test"></label>
<span id="salary-label">Salary expectations</span><span id="salary-unit">per month</span>
<input name="salary" aria-labelledby="salary-label salary-unit" aria-label="less specific" aria-describedby="salary-help" value="450000">
<p id="salary-help">In local currency, after tax.</p>
<fieldset><legend>Availability</legend><input name="start" type="date" value="2026-12-01"></fieldset>
<fieldset disabled><legend>Existing review</legend><label>Approved <input type="checkbox" checked value="yes"></label></fieldset>
<section><h2>Recent experience</h2><textarea name="experience" readonly>First line\n  Second line</textarea></section>
<input placeholder="Portfolio link" name="portfolio" value="https://example.test/work">
<input title="Preferred language" name="language" value="English">
<label>Location <select name="location"><option value="vn" selected>Vietnam</option><option value="ru" disabled>Russia</option></select></label>
<div role="combobox" aria-label="Preferred team" tabindex="0" aria-expanded="false"></div>
<label>Password <input type="password" name="password" value="never-read-this"></label>
<label>Resume <input type="file" name="resume"></label>
<input type="hidden" value="hidden-secret"><div hidden><label>Invisible <input value="invisible"></label></div>
<button type="submit">Submit</button><button type="button">Next</button>
<iframe title="External application questions" src="${childBase}/questions"></iframe>
<iframe hidden title="Hidden questions" src="${childBase}/hidden"></iframe>
</form>
<script>
globalThis.events=[];for(const name of ['input','change','click','submit'])document.addEventListener(name,e=>events.push(name));
for(const name of ['password','resume'])Object.defineProperty(document.querySelector('[name="'+name+'"]'),'value',{get(){throw new Error('Sensitive field was read')}});
</script>`);
  });
  await new Promise((resolve) => main.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${main.address().port}/application`,
    childBase,
    requests,
    get submits() {
      return submits;
    },
    setAssignmentImage(bytes, path = '/image-instructions.png') {
      images.get(path).bytes = bytes;
    },
    async close() {
      await Promise.all([
        new Promise((resolve) => main.close(resolve)),
        new Promise((resolve) => child.close(resolve)),
      ]);
    },
  };
};

// Deterministic same-document drift, shared by the browser regression and MCP.
export const driftFormDocumentClock = () => {
  const origin = globalThis.performance.timeOrigin;
  let reads = 0;
  Object.defineProperty(globalThis.performance, 'timeOrigin', {
    configurable: true,
    get: () => origin + ++reads,
  });
};
