import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = join(ROOT, 'raw');
const OUTPUT = join(ROOT, 'pms-functionality-walkthrough.mp4');
const APP = 'http://localhost:3000';
const API = 'http://localhost:4000/api';
const SCALE = Number(process.env.WAIT_SCALE ?? '1');
const PASSWORD = 'StudioPass1';
const STAMP = Date.now();

const northwind = {
  org: 'Northwind Studio',
  adminName: 'Maya Chen',
  adminEmail: `maya.chen.${STAMP}@northwindstudio.com`,
  managerName: 'Priya Shah',
  managerEmail: `priya.shah.${STAMP}@northwindstudio.com`,
  employeeName: 'Jordan Lee',
  employeeEmail: `jordan.lee.${STAMP}@northwindstudio.com`,
};

const harbor = {
  org: 'Harbor Logistics',
  adminName: 'Noah Patel',
  adminEmail: `noah.patel.${STAMP}@harborlogistics.com`,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(40, Math.round(ms * SCALE))));

const pause = async (page, ms) => {
  await page.waitForTimeout(Math.max(40, Math.round(ms * SCALE)));
};

const linger = async (page, ms = 6500) => {
  await pause(page, ms);
};

const api = async (path, { method = 'GET', body, token } = {}) => {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(`${method} ${path} failed: ${payload?.error?.message ?? response.status} ${JSON.stringify(payload)}`);
  }
  return payload.data;
};

const tokenFromPreview = async (previewUrl) => {
  let lastError;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const html = await fetch(previewUrl).then((response) => response.text());
      const match = html.match(/verify-email\?token(?:=|&#x3D;)([a-f0-9]+)/i);
      if (!match) {
        throw new Error(`Could not extract verification token from ${previewUrl}`);
      }
      return match[1];
    } catch (error) {
      lastError = error;
      await sleep(1500 * attempt);
    }
  }
  throw lastError;
};

const seedHarbor = async () => {
  const registered = await api('/auth/register-organization', {
    method: 'POST',
    body: {
      organizationName: harbor.org,
      name: harbor.adminName,
      email: harbor.adminEmail,
      password: PASSWORD,
    },
  });
  const token = await tokenFromPreview(registered.previewUrl);
  await api('/auth/verify-email', { method: 'POST', body: { token } });
};

const runReminders = () => {
  execFileSync(
    'npx',
    [
      'tsx',
      '-e',
      'import { connectDatabase } from "./src/config/db.ts"; import { connectRedis } from "./src/config/redis.ts"; import { runReminderJob } from "./src/jobs/reminders.ts"; (async () => { await connectDatabase(); await connectRedis(); await runReminderJob(); process.exit(0); })().catch((error) => { console.error(error); process.exit(1); });',
    ],
    { cwd: join(ROOT, '..', 'backend'), stdio: 'inherit' },
  );
};

const injectCursor = async (page) => {
  await page.addInitScript(() => {
    const install = () => {
      if (document.getElementById('demo-cursor')) {
        return;
      }
      const style = document.createElement('style');
      style.textContent = 'nextjs-portal,[data-next-badge-root],#devtools-indicator{display:none!important}';
      document.documentElement.appendChild(style);
      const cursor = document.createElement('div');
      cursor.id = 'demo-cursor';
      cursor.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 3.5 19 12.2l-6.1 1.5 3.4 6.6-2.5 1.3-3.4-6.6L4 19.2V3.5Z" fill="#111827" stroke="#fff" stroke-width="1.2"/></svg>';
      cursor.style.cssText = [
        'position:fixed',
        'left:0',
        'top:0',
        'width:22px',
        'height:22px',
        'pointer-events:none',
        'z-index:2147483647',
        'transform:translate(-2px,-2px)',
      ].join(';');
      document.documentElement.appendChild(cursor);
      window.addEventListener(
        'mousemove',
        (event) => {
          cursor.style.left = `${event.clientX}px`;
          cursor.style.top = `${event.clientY}px`;
        },
        true,
      );
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', install);
    } else {
      install();
    }
  });
};

const humanMove = async (page, locator) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Target is not visible');
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 16 });
  await pause(page, 160);
};

const humanClick = async (page, locator) => {
  await humanMove(page, locator);
  await locator.click();
};

const humanType = async (page, locator, value) => {
  await humanClick(page, locator);
  await locator.fill('');
  await locator.pressSequentially(value, { delay: Math.max(18, Math.round(55 * SCALE)) });
};

const chooseOption = async (page, optionText) => {
  const option = page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').filter({
    hasText: optionText,
  }).last();
  await option.waitFor({ state: 'visible' });
  await humanClick(page, option);
};

const pickCalendarDay = async (page, date) => {
  const dropdown = page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)').last();
  await dropdown.waitFor({ state: 'visible' });
  const targetMonth = date.toLocaleString('en-US', { month: 'short' });
  const targetYear = String(date.getFullYear());
  const day = String(date.getDate());

  for (let i = 0; i < 14; i += 1) {
    const headers = await dropdown.locator('.ant-picker-header-view').allInnerTexts();
    const panelIndex = headers.findIndex((header) => header.includes(targetMonth) && header.includes(targetYear));
    if (panelIndex >= 0) {
      const panel = dropdown.locator('.ant-picker-panel').nth(panelIndex);
      const cell = panel.locator('.ant-picker-cell-in-view').filter({ hasText: new RegExp(`^${day}$`) }).first();
      await humanClick(page, cell);
      return;
    }

    const firstHeader = headers[0] ?? '';
    const current = new Date(`${firstHeader} 1`);
    const goNext = Number.isNaN(current.getTime()) ? true : date > current;
    const nav = dropdown.locator(goNext ? '.ant-picker-header-next-btn' : '.ant-picker-header-prev-btn');
    const visibleNav = nav.locator('visible=true').last();
    await humanClick(page, visibleNav);
    await pause(page, 250);
  }

  throw new Error(`Could not find calendar day for ${date.toISOString()}`);
};

const submitLogin = async (page, email, password) => {
  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  await pause(page, 900);
  await humanType(page, page.getByLabel('Email'), email);
  await humanType(page, page.getByLabel('Password'), password);
  await pause(page, 400);
  await humanClick(page, page.getByRole('button', { name: 'Sign in' }));
};

const login = async (page, email, password) => {
  await submitLogin(page, email, password);
  try {
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ timeout: 15000 });
  } catch (error) {
    const alert = await page.locator('.ant-alert').allInnerTexts();
    throw new Error(`Login failed for ${email}: ${alert.join(' | ') || error.message}`);
  }
};

const logout = async (page) => {
  await humanClick(page, page.getByRole('button', { name: 'Logout' }));
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  await pause(page, 1200);
};

const verifyFromUiLink = async (page) => {
  const href = await page.getByRole('link', { name: 'Open verification email' }).getAttribute('href');
  const token = await tokenFromPreview(href);
  await page.goto(`${APP}/verify-email?token=${token}`, { waitUntil: 'networkidle' });
  await page.getByText('Email verified successfully. You can now log in.').waitFor();
  await pause(page, 1800);
};

const addUser = async (page, { name, email, role }) => {
  await humanClick(page, page.getByRole('button', { name: 'Add user' }));
  await page.getByRole('dialog', { name: 'Add organization user' }).waitFor();
  await pause(page, 500);
  await humanType(page, page.getByLabel('Name'), name);
  await humanType(page, page.getByLabel('Email'), email);
  await humanType(page, page.getByLabel('Temporary password'), PASSWORD);
  await humanClick(page, page.getByLabel('Role'));
  await chooseOption(page, role);
  await pause(page, 400);
  await humanClick(page, page.getByRole('button', { name: 'OK' }));
  await page.getByText(email).waitFor();
  await page.getByText('Verification email sent').waitFor();
  await pause(page, 1400);
  const href = await page.getByRole('link', { name: 'Open verification email' }).getAttribute('href');
  return tokenFromPreview(href);
};

const createTask = async (page, { title, description, assignee, priority, dueDate }) => {
  await humanClick(page, page.getByRole('button', { name: 'New task' }));
  await page.getByRole('dialog', { name: 'Create task' }).waitFor();
  await pause(page, 400);
  await humanType(page, page.getByLabel('Title'), title);
  await humanType(page, page.getByLabel('Description'), description);
  await humanClick(page, page.getByLabel('Assignee'));
  await chooseOption(page, assignee);
  await humanClick(page, page.getByLabel('Priority'));
  await chooseOption(page, priority);
  await humanClick(page, page.getByLabel('Due date'));
  await pickCalendarDay(page, dueDate);
  await pause(page, 350);
  await humanClick(page, page.getByRole('button', { name: 'OK' }));
  await page.getByRole('button', { name: new RegExp(title) }).waitFor();
  await pause(page, 1100);
};

const changeKanbanStatus = async (page, taskTitle, status) => {
  const card = page.locator('.ant-card').filter({ hasText: taskTitle }).first();
  await humanClick(page, card.locator('.ant-select'));
  await chooseOption(page, status);
  await page.locator('.ant-card').filter({ hasText: taskTitle }).filter({ hasText: status }).waitFor();
  await pause(page, 1200);
};

const main = async () => {
  rmSync(VIDEO_DIR, { recursive: true, force: true });
  mkdirSync(VIDEO_DIR, { recursive: true });
  await seedHarbor();

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--window-size=1440,900'],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: VIDEO_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  await injectCursor(page);

  const today = new Date();
  const overdueDate = new Date(today);
  overdueDate.setDate(today.getDate() - 3);
  const dueSoonDate = new Date(today);
  dueSoonDate.setDate(today.getDate() + 1);
  const laterDate = new Date(today);
  laterDate.setDate(today.getDate() + 8);
  const projectEnd = new Date(today);
  projectEnd.setDate(today.getDate() + 18);

  await page.goto(`${APP}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  await linger(page, 4000);

  await submitLogin(page, northwind.adminEmail, 'WrongPass1');
  await page.getByText('Invalid email or password').waitFor();
  await linger(page, 3500);

  await humanClick(page, page.getByRole('link', { name: 'Create organization' }));
  await page.getByRole('heading', { name: 'Register organization' }).waitFor();
  await pause(page, 1200);
  await humanType(page, page.getByLabel('Organization name'), northwind.org);
  await humanType(page, page.getByLabel('Admin name'), northwind.adminName);
  await humanType(page, page.getByLabel('Admin email'), northwind.adminEmail);
  await humanType(page, page.getByLabel('Password'), PASSWORD);
  await humanClick(page, page.getByRole('button', { name: 'Create organization' }));
  await page.getByText('Organization registered. Check your email to verify the admin account.').waitFor();
  await linger(page, 4500);
  const adminPreviewUrl = await page.getByRole('link', { name: 'Open verification email' }).getAttribute('href');

  await humanClick(page, page.getByRole('link', { name: 'Sign in' }));
  await submitLogin(page, northwind.adminEmail, PASSWORD);
  await page.getByText('Verify your email before logging in').waitFor();
  await linger(page, 3500);

  const adminToken = await tokenFromPreview(adminPreviewUrl);
  await page.goto(`${APP}/verify-email?token=${adminToken}`, { waitUntil: 'networkidle' });
  await page.getByText('Email verified successfully. You can now log in.').waitFor();
  await linger(page, 4000);

  await humanClick(page, page.getByRole('button', { name: 'Go to login' }));
  await login(page, northwind.adminEmail, PASSWORD);
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await linger(page, 7000);

  await humanClick(page, page.getByRole('menuitem', { name: 'Users' }));
  await page.getByRole('heading', { name: 'Users' }).waitFor();
  await pause(page, 1400);
  await humanClick(page, page.getByRole('button', { name: 'Deactivate' }).last());
  await page.getByText('You cannot deactivate your own account').waitFor();
  await linger(page, 3500);

  const managerToken = await addUser(page, {
    name: northwind.managerName,
    email: northwind.managerEmail,
    role: 'Manager',
  });
  const employeeToken = await addUser(page, {
    name: northwind.employeeName,
    email: northwind.employeeEmail,
    role: 'Employee',
  });
  await api('/auth/verify-email', { method: 'POST', body: { token: managerToken } });
  await api('/auth/verify-email', { method: 'POST', body: { token: employeeToken } });
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText(northwind.employeeEmail).waitFor();
  await linger(page, 4500);

  await humanClick(page, page.getByRole('menuitem', { name: 'Projects' }));
  await page.getByRole('heading', { name: 'Projects' }).waitFor();
  await pause(page, 1000);
  await humanClick(page, page.getByRole('button', { name: 'New project' }));
  await page.getByRole('dialog', { name: 'Create project' }).waitFor();
  await humanType(page, page.getByLabel('Name'), 'Website Redesign');
  await humanType(page, page.getByLabel('Description'), 'Rebuild the marketing site and launch the new homepage.');
  await humanClick(page, page.getByLabel('Start and deadline'));
  await pickCalendarDay(page, today);
  await pause(page, 300);
  await pickCalendarDay(page, projectEnd);
  await humanClick(page, page.getByLabel('Members'));
  await chooseOption(page, 'Maya Chen (admin)');
  await chooseOption(page, 'Priya Shah (manager)');
  await chooseOption(page, 'Jordan Lee (employee)');
  await page.keyboard.press('Escape');
  await pause(page, 400);
  await humanClick(page, page.getByRole('button', { name: 'OK' }));
  await page.getByRole('link', { name: 'Website Redesign' }).waitFor();
  await pause(page, 1400);
  await humanClick(page, page.getByRole('link', { name: 'Website Redesign' }));
  await page.getByRole('heading', { name: 'Website Redesign' }).waitFor();
  await linger(page, 4000);
  const projectUrl = page.url();

  await createTask(page, {
    title: 'Homepage copy',
    description: 'Draft the new homepage headline and supporting sections.',
    assignee: 'Jordan Lee',
    priority: 'High',
    dueDate: dueSoonDate,
  });
  await createTask(page, {
    title: 'Fix checkout bug',
    description: 'Resolve the overdue payment confirmation issue.',
    assignee: 'Jordan Lee',
    priority: 'Critical',
    dueDate: overdueDate,
  });
  await createTask(page, {
    title: 'QA checklist',
    description: 'Prepare the launch checklist for design and engineering.',
    assignee: 'Maya Chen',
    priority: 'Medium',
    dueDate: laterDate,
  });

  await changeKanbanStatus(page, 'Homepage copy', 'In Progress');
  await changeKanbanStatus(page, 'QA checklist', 'In Review');
  await changeKanbanStatus(page, 'QA checklist', 'Completed');
  await linger(page, 6500);

  runReminders();

  await humanClick(page, page.getByRole('menuitem', { name: 'Dashboard' }));
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await linger(page, 8000);

  await humanClick(page, page.getByRole('menuitem', { name: 'Tasks' }));
  await page.getByRole('heading', { name: 'Tasks' }).waitFor();
  await pause(page, 1200);
  await humanType(page, page.getByPlaceholder('Search by title'), 'Homepage');
  await pause(page, 1400);
  await humanClick(page, page.getByPlaceholder('Search by title'));
  await page.getByPlaceholder('Search by title').fill('');
  await pause(page, 900);
  await humanClick(page, page.locator('.ant-select').filter({ hasText: 'Status' }).first());
  await chooseOption(page, 'In Progress');
  await linger(page, 4000);

  await humanClick(page, page.getByRole('menuitem', { name: 'Activity' }));
  await page.getByRole('heading', { name: 'Activity log' }).waitFor();
  await linger(page, 6500);

  await humanClick(page, page.locator('header button').first());
  await page.getByText('Notifications').waitFor();
  await linger(page, 4000);
  await page.keyboard.press('Escape');

  await logout(page);

  await login(page, northwind.employeeEmail, PASSWORD);
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await linger(page, 6500);
  await humanClick(page, page.locator('header button').first());
  await page.getByText('Notifications').waitFor();
  await pause(page, 1400);
  const overdueNotice = page.getByRole('button', { name: /Task overdue/ });
  if (await overdueNotice.count()) {
    await humanClick(page, overdueNotice.first());
    await pause(page, 1000);
  }
  await page.keyboard.press('Escape');

  await page.goto(`${APP}/users`, { waitUntil: 'networkidle' });
  await page.getByText('You do not have permission to access this page.').waitFor();
  await linger(page, 4000);
  await humanClick(page, page.getByRole('link', { name: 'Back to dashboard' }));
  await pause(page, 800);
  await humanClick(page, page.getByRole('menuitem', { name: 'Projects' }));
  await humanClick(page, page.getByRole('link', { name: 'Website Redesign' }));
  await page.getByRole('heading', { name: 'Website Redesign' }).waitFor();
  await pause(page, 1200);
  await changeKanbanStatus(page, 'Homepage copy', 'In Review');
  await linger(page, 4000);
  await logout(page);

  await login(page, northwind.managerEmail, PASSWORD);
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await linger(page, 6500);
  await humanClick(page, page.locator('header button').first());
  await page.getByText('Notifications').waitFor();
  await pause(page, 1600);
  await page.keyboard.press('Escape');
  await humanClick(page, page.getByRole('menuitem', { name: 'Activity' }));
  await page.getByRole('heading', { name: 'Activity log' }).waitFor();
  await linger(page, 4500);
  await page.goto(`${APP}/users`, { waitUntil: 'networkidle' });
  await page.getByText('You do not have permission to access this page.').waitFor();
  await linger(page, 4000);
  await humanClick(page, page.getByRole('menuitem', { name: 'Projects' }));
  await page.getByRole('heading', { name: 'Projects' }).waitFor();
  await pause(page, 1000);
  await humanClick(page, page.getByRole('button', { name: 'New project' }));
  await page.getByRole('dialog', { name: 'Create project' }).waitFor();
  await humanType(page, page.getByLabel('Name'), 'Support Portal');
  await humanType(page, page.getByLabel('Description'), 'Internal portal for customer support workflows.');
  await humanClick(page, page.getByLabel('Start and deadline'));
  await pickCalendarDay(page, today);
  await pickCalendarDay(page, projectEnd);
  await humanClick(page, page.getByRole('button', { name: 'OK' }));
  await page.getByRole('link', { name: 'Support Portal' }).waitFor();
  await linger(page, 4500);
  await logout(page);

  await login(page, harbor.adminEmail, PASSWORD);
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  await linger(page, 6500);
  await humanClick(page, page.getByRole('menuitem', { name: 'Projects' }));
  await page.getByRole('heading', { name: 'Projects' }).waitFor();
  await linger(page, 4000);
  await page.goto(projectUrl, { waitUntil: 'networkidle' });
  await page.getByText('Project not found').waitFor();
  await linger(page, 6500);
  await logout(page);
  await linger(page, 3000);

  await context.close();
  await browser.close();

  const rawFile = readdirSync(VIDEO_DIR).find((file) => file.endsWith('.webm'));
  if (!rawFile) {
    throw new Error('Playwright did not produce a video file');
  }
  const rawPath = join(VIDEO_DIR, rawFile);
  execFileSync(
    'ffmpeg',
    ['-y', '-i', rawPath, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUTPUT],
    { stdio: 'inherit' },
  );
  const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUTPUT], {
    encoding: 'utf8',
  }).trim();
  console.log(JSON.stringify({ output: OUTPUT, durationSeconds: Number(probe) }, null, 2));
};

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
