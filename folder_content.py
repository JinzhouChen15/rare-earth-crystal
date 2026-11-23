"""Read the exhibit's local Chinese Markdown templates and page-owned images."""

from pathlib import Path
import re
from urllib.parse import quote

THEMES = {'talent': '人才团队', 'platform': '平台建设', 'system': '创新体系'}
PAGE_DIR = re.compile(r'(\d{2,8})-(.+)')
SLUG = re.compile(r'[a-z][a-z0-9-]*')
FIELD = re.compile(r'([^:：]+)[:：]\s*(.*)')
IMAGE_TYPES = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}

PAGE_SECTIONS = ('图文轮播', '关键数据与概念', '专题要点')
HOME_SECTIONS = ('首页数据', '首页摘要', '年份对比', '魔方面', '精选资讯')
SLIDE_FIELDS = ('标识', '图片', '图注', '旋转', '解说')
HOME_FIELDS = ('标题', '说明', '图注', '配图', '图片说明', '图像位置', '备注')


def simple_name(name):
    return (name and not name.startswith('.') and
            not any(c in name for c in '/\\:') and
            all(ord(c) >= 32 for c in name))


def image_type(path):
    extension = path.suffix.lower()
    with path.open('rb') as image:
        head = image.read(12)
    if extension == '.png' and head.startswith(b'\x89PNG\r\n\x1a\n'):
        return IMAGE_TYPES[extension]
    if extension in ('.jpg', '.jpeg') and head.startswith(b'\xff\xd8\xff'):
        return IMAGE_TYPES[extension]
    if extension == '.webp' and head.startswith(b'RIFF') and head[8:12] == b'WEBP':
        return IMAGE_TYPES[extension]
    raise ValueError('图片格式或文件内容不正确')


def child_folder(parent, name):
    path = parent / name
    if not simple_name(name) or path.is_symlink() or not path.is_dir():
        raise ValueError('找不到普通文件夹')
    return path


def child_file(parent, name):
    path = parent / name
    if not simple_name(name) or path.is_symlink() or not path.is_file():
        raise ValueError('找不到同目录的普通文件')
    return path


def sections(lines, depth):
    """Return lines before the first heading and the ordered heading blocks."""
    prefix = '#' * depth + ' '
    preamble = []
    blocks = []
    body = preamble
    for line in lines:
        if line.startswith(prefix):
            body = []
            blocks.append((line[len(prefix):].strip(), body))
        else:
            body.append(line)
    return preamble, blocks


def text(lines):
    return '\n'.join(lines).strip()


class FolderContent:
    def __init__(self, root):
        self.root = Path(root).resolve()
        self.issues = []

    def issue(self, at, message):
        self.issues.append({
            'file': str(at.relative_to(self.root)) if at != self.root else '展项资料',
            'message': message,
        })

    def markdown(self, folder, filename, allowed):
        path = folder / filename
        try:
            path = child_file(folder, filename)
            with path.open('rb') as stream:
                raw = stream.read(1024 * 1024 + 1)
            if len(raw) > 1024 * 1024:
                raise ValueError('文字文件超过 1 MB')
            lines = raw.decode('utf-8-sig').splitlines()
        except (OSError, UnicodeError, ValueError) as error:
            self.issue(path, f'读取失败，请检查文件名和 UTF-8 编码（{error}）。')
            return None

        intro, chapters = sections(lines, 1)
        if text(intro) or len(chapters) != 1 or not chapters[0][0]:
            self.issue(path, '首行需要“# 页面标题”，全页只保留一个一级标题。')
            return None
        title, body = chapters[0]
        preamble, groups = sections(body, 2)
        accepted = {}
        for name, part in groups:
            if name not in allowed:
                self.issue(path, f'无法识别小节“{name}”。请对照资料样板。')
            elif name in accepted:
                self.issue(path, f'小节“{name}”重复。已读取第一组。')
            else:
                accepted[name] = part
        return path, title, preamble, accepted

    def fields(self, lines, allowed, path, multiline=None):
        values = {}
        reading = False
        for line in lines:
            if reading:
                values[multiline] += '\n' + line
            elif line.strip():
                match = FIELD.fullmatch(line.strip())
                key = match[1].strip() if match else ''
                if key not in allowed:
                    self.issue(path, f'无法识别字段“{(key or line.strip())[:65]}”。')
                    continue
                if key in values:
                    self.issue(path, f'字段“{key}”重复。已读取第一项。')
                    continue
                values[key] = match[2].strip()
                reading = key == multiline
        return {key: value.strip() for key, value in values.items()}

    def rows(self, lines, limit, path):
        result = []
        for line in lines:
            if not line.strip():
                continue
            parts = [cell.strip() for cell in line.strip()[2:].split('|')]
            if not line.strip().startswith('- ') or not parts[0] or len(parts) > limit:
                self.issue(path, f'列表行格式错误，已略过“{line.strip()[:60]}”。')
            else:
                result.append(parts + [''] * (limit - len(parts)))
        return result

    def image(self, folder, name, source):
        if not name:
            return ''
        try:
            path = child_file(folder, name)
            image_type(path)
        except (OSError, ValueError):
            self.issue(source, f'配图“{name}”无法读取。图片须在本页文件夹内，格式为 PNG、JPG 或 WebP。')
            return ''
        return '/media/' + '/'.join(quote(part, safe='') for part in path.relative_to(self.root).parts)

    def slides(self, lines, path):
        preamble, groups = sections(lines, 3)
        if text(preamble):
            self.issue(path, '轮播每组须以“### 图文标题”开始。')
        used = set()
        result = []
        for index, (title, body) in enumerate(groups, 1):
            if not title:
                self.issue(path, '有一组轮播缺少标题，已略过。')
                continue
            fields = self.fields(body, SLIDE_FIELDS, path, '解说')
            slug = fields.get('标识') or f'slide-{index}'
            if not SLUG.fullmatch(slug) or slug in used:
                self.issue(path, f'轮播标识“{slug}”无效或重复，该组已略过。')
                continue
            used.add(slug)
            rotation = fields.get('旋转', '')
            if rotation not in ('', '0', '-90', '90'):
                self.issue(path, f'轮播“{title}”的旋转值无效，按原方向显示。')
                rotation = ''
            result.append({
                'id': slug, 'title': title, 'text': fields.get('解说', ''),
                'image': self.image(path.parent, fields.get('图片', ''), path),
                'caption': fields.get('图注', ''), 'rotation': int(rotation or 0),
            })
        return result

    def page(self, folder, order):
        doc = self.markdown(folder, '内容.md', PAGE_SECTIONS)
        if doc is None:
            return None
        path, title, preamble, groups = doc
        fields = self.fields(preamble, ('页面标识', '出处'), path)
        slug = fields.get('页面标识') or f'page-{order}'
        if not SLUG.fullmatch(slug):
            self.issue(path, '页面标识须以小写字母开头，只用小写字母、数字和短横线。')
            return None
        stray_news, items = sections(groups.get('专题要点', []), 3)
        if text(stray_news):
            self.issue(path, '专题要点每条须以“### 条目标题”开始。')
        if any(not label for label, _ in items):
            self.issue(path, '专题要点含空标题，已略过。')
        slides = self.slides(groups.get('图文轮播', []), path)
        highlights = [
            {'value': value, 'unit': unit, 'note': note}
            for value, unit, note in self.rows(groups.get('关键数据与概念', []), 3, path)
        ]
        stories = [{'title': title, 'body': text(body)} for title, body in items if title]
        if not (slides or highlights or stories):
            self.issue(path, '没有可展示的图文、数据或要点，已跳过这一页。')
            return None
        return {'id': slug, 'title': title, 'reference': fields.get('出处', ''),
                'slides': slides, 'highlights': highlights, 'stories': stories}

    def home(self, theme):
        folder = theme / '首页资料'
        try:
            folder = child_folder(theme, '首页资料')
        except ValueError:
            self.issue(folder, '缺少首页资料文件夹。')
            return {}
        doc = self.markdown(folder, '首页.md', HOME_SECTIONS)
        if doc is None:
            return {}
        path, _, _, groups = doc
        fields = self.fields(groups.get('首页摘要', []), HOME_FIELDS, path)
        frames = []
        for title, summary, value, icon, target in self.rows(groups.get('魔方面', []), 5, path):
            if target and (len(target.split('/')) > 2 or not all(SLUG.fullmatch(part) for part in target.split('/'))):
                self.issue(path, f'“{title}”的详情标识格式不对，应填写“页面标识”或“页面标识/轮播标识”。')
                target = ''
            frames.append({'title': title, 'summary': summary, 'value': value, 'icon': icon, 'target': target})
        position = fields.get('图像位置', '50% 45%')
        if not re.fullmatch(r'(?:100|[0-9]{1,2})% (?:100|[0-9]{1,2})%', position):
            self.issue(path, '图像位置格式错误，已使用默认位置。')
            position = '50% 45%'
        figures = []
        for year, total in self.rows(groups.get('年份对比', []), 2, path):
            if re.fullmatch(r'[0-9]{4}', year) and re.fullmatch(r'[0-9]{1,9}', total):
                figures.append({'year': int(year), 'total': int(total)})
            else:
                self.issue(path, '年份对比需填写四位年份和非负整数人数。')
        headlines = {}
        face_titles = {face['title'] for face in frames}
        for face, title, summary, icon, target in self.rows(groups.get('精选资讯', []), 5, path):
            if face not in face_titles or not title or not summary:
                self.issue(path, f'精选资讯“{title or face}”须填写有效的魔方专题、标题和简介。')
                continue
            if target and (len(target.split('/')) != 2 or not all(SLUG.fullmatch(part) for part in target.split('/'))):
                self.issue(path, f'精选资讯“{title}”的图文标识须填写“页面标识/轮播标识”。')
                continue
            items = headlines.setdefault(face, [])
            if len(items) < 3:
                items.append({'title': title, 'summary': summary, 'icon': icon, 'imageTarget': target})
        return {
            'stats': [{'v': value, 'u': unit, 'l': label}
                      for value, unit, label in self.rows(groups.get('首页数据', []), 3, path)],
            'faces': frames,
            'headlines': headlines,
            'story': {'heading': fields.get('标题', ''), 'summary': fields.get('说明', ''),
                      'caption': fields.get('图注', ''), 'pending': fields.get('备注', ''),
                      'image': self.image(folder, fields.get('配图', ''), path),
                      'alt': fields.get('图片说明', ''), 'position': position, 'figures': figures},
        }

    def load(self):
        result = {'themes': {}, 'home': {}, 'issues': self.issues}
        for key, name in THEMES.items():
            pages = result['themes'][key] = []
            result['home'][key] = {}
            theme = self.root / name
            try:
                theme = child_folder(self.root, name)
                children = list(theme.iterdir())
            except (OSError, ValueError):
                self.issue(theme, '找不到主题目录，或没有读取权限。')
                continue
            result['home'][key] = self.home(theme)
            folders = []
            for entry in children:
                if entry.name.startswith('.') or entry.name == '首页资料':
                    continue
                order = PAGE_DIR.fullmatch(entry.name)
                if not order or entry.is_symlink() or not entry.is_dir():
                    self.issue(entry, '分页须用普通文件夹，命名示例为“01-页面名称”。')
                else:
                    folders.append((int(order[1]), entry))
            ids = set()
            orders = set()
            for order, entry in sorted(folders, key=lambda item: (item[0], item[1].name)):
                if order in orders:
                    self.issue(entry, '分页排序号重复。同号页面按文件夹名称排序。')
                orders.add(order)
                page = self.page(entry, order)
                if page is None:
                    continue
                if page['id'] in ids:
                    self.issue(entry, '页面标识重复。请清空复制来的旧标识或填写新的标识。')
                    continue
                ids.add(page['id'])
                pages.append(page)
            if not pages:
                self.issue(theme, '本主题暂无可用页面，请检查分页文件夹和内容.md。')
        return result

    def open_image(self, parts):
        if len(parts) != 3 or parts[0] not in THEMES.values():
            raise ValueError('不在资料目录内')
        theme = child_folder(self.root, parts[0])
        folder = child_folder(theme, parts[1])
        if folder.name != '首页资料' and not PAGE_DIR.fullmatch(folder.name):
            raise ValueError('不是分页目录')
        path = child_file(folder, parts[2])
        mime = image_type(path)
        return path, mime
