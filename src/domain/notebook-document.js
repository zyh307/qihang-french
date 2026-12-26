import { strToU8, zipSync } from 'fflate';
import { primaryMeaning } from './meanings.js';
import { cardPartOfSpeech, displayForm } from './word-display.js';

export const notebookMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const wordNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml = body => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body);
const escape = text => String(text ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const relations = (type, target) => xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relNS}/${type}" Target="${target}"/></Relationships>`);
const widths = [850, 3660, 1450, 3786];

function run(text, size, color, bold = false) {
  return `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei"/>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
}

function row(values, index) {
  const header = index === 0;
  const fill = header ? '435789' : index % 2 ? 'FFFFFF' : 'F1F5FB';
  const cells = values.map((value, i) => {
    const text = run(value, header ? 20 : [18, 23, 19, 21][i], header ? 'FFFFFF' : ['586985','203659','526683','283A52'][i], header || i === 1);
    return `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/><w:shd w:val="clear" w:fill="${fill}"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:after="0" w:before="0"/><w:jc w:val="${i ? 'left' : 'center'}"/></w:pPr>${text}</w:p></w:tc>`;
  });
  return `<w:tr><w:trPr><w:cantSplit/>${header ? '<w:tblHeader/>' : ''}</w:trPr>${cells.join('')}</w:tr>`;
}

function columns({ p, w, baseWordId }, number) {
  if (w.conjugation) {
    const base = p.words.find(word => word.id === baseWordId);
    return [number, w.conjugation.lemma, 'v.', w.conjugation.tense + ' · ' + primaryMeaning(base || w)];
  }
  const forms = [...new Set(w.forms.map(form => displayForm(w, form)))];
  return [number, forms.join(' / '), cardPartOfSpeech(w), primaryMeaning(w)];
}

// Yield between batches so large notebooks share the same UI time budget as the list.
export function* notebookDocument(entries, title, date) {
  const rows = [row(['序号', '法语', '词性', '中文释义'], 0)];
  for (let i = 0; i < entries.length; i++) {
    rows.push(row(columns(entries[i], i + 1), i + 1));
    if (i % 64 === 63) yield;
  }
  const grid = widths.map(width => `<w:gridCol w:w="${width}"/>`).join('');
  const document = xml(`<w:document xmlns:w="${wordNS}" xmlns:r="${relNS}"><w:body>
    <w:p><w:pPr><w:keepNext/><w:spacing w:after="60"/></w:pPr>${run(title, 38, '203659', true)}</w:p>
    <w:p><w:pPr><w:keepNext/><w:spacing w:after="240"/></w:pPr>${run('启航法语    /    ' + date + '    /    ' + entries.length + ' 个词条', 19, '526683')}</w:p>
    <w:tbl><w:tblPr><w:tblW w:w="9746" w:type="dxa"/><w:tblLayout w:type="fixed"/>
      <w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="95" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="95" w:type="dxa"/></w:tblCellMar>
    </w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rows.join('')}</w:tbl>
    <w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="480" w:footer="480" w:gutter="0"/></w:sectPr>
  </w:body></w:document>`);
  yield;
  return zipSync({
    '[Content_Types].xml': xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="${notebookMime}.main+xml"/>
      <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
    </Types>`),
    '_rels/.rels': relations('officeDocument', 'word/document.xml'),
    'word/document.xml': document,
    'word/_rels/document.xml.rels': relations('footer', 'footer1.xml'),
    'word/footer1.xml': xml(`<w:ftr xmlns:w="${wordNS}"><w:p><w:pPr><w:jc w:val="right"/></w:pPr>${run(title + '     /     ', 18, '526683')}<w:fldSimple w:instr="PAGE">${run('1', 18, '526683')}</w:fldSimple></w:p></w:ftr>`)
  }, { level: 1 });
}
