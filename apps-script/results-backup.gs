// 새 독립 Apps Script 프로젝트에 붙여넣는다. 기존 기록 스크립트에 합치지 않는다.
function setupBackup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) {
    var book = SpreadsheetApp.create('SWAI 공개 결과 백업');
    var tab = book.getSheets()[0];
    tab.setName('results');
    tab.appendRow(['publish_id', 'name', 'ending', 'summary', 'created_at']);
    tab.setFrozenRows(1);
    props.setProperty('SHEET_ID', book.getId());
  }
  if (!props.getProperty('BACKUP_TOKEN')) props.setProperty('BACKUP_TOKEN', Utilities.getUuid() + Utilities.getUuid());
}
function doPost(e) {
  var reply = function(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); };
  var lock = LockService.getScriptLock();
  try {
    var p = JSON.parse(e.postData.contents), props = PropertiesService.getScriptProperties();
    if (!props.getProperty('BACKUP_TOKEN') || p.token !== props.getProperty('BACKUP_TOKEN')) return reply({ ok: false });
    if (p.action !== 'list' && p.action !== 'publish') return reply({ ok: false });
    lock.waitLock(5000);
    var tab = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('results');
    if (p.action === 'list') {
      var end = tab.getLastRow(), rows = end > 1 ? tab.getRange(Math.max(2, end - 2), 1, Math.min(3, end - 1), 5).getValues() : [];
      return reply({ ok: true, results: rows.reverse().map(function(row) { return { name: row[1], ending: row[2], summary: row[3], createdAt: new Date(row[4]).toISOString() }; }) });
    }
    var item = p.payload, endings = ['ai', 'game', 'recommend', 'security', 'sre', 'public', 'backend', 'frontend', 'data', 'mobile', 'rider', 'leave', 'rest'];
    if (!item || typeof item.publishId !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(item.publishId) || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 32 || endings.indexOf(item.ending) < 0 || typeof item.summary !== 'string' || item.summary.length > 200) return reply({ ok: false });
    // 잠금 안에서 ID 조회 + 저장. 같은 ID 재시도는 기존 행을 바꾸지 않는다.
    if (tab.getLastRow() > 1 && tab.getRange(2, 1, tab.getLastRow() - 1, 1).createTextFinder(item.publishId).matchEntireCell(true).useRegularExpression(false).findNext()) return reply({ ok: true });
    // Sheets API RAW 입력으로 =,+,-,@ 등을 수식으로 실행하지 않고 원문 그대로 저장.
    Sheets.Spreadsheets.Values.append({ values: [[item.publishId, item.name.trim(), item.ending, item.summary, new Date().toISOString()]] }, props.getProperty('SHEET_ID'), 'results!A:E', { valueInputOption: 'RAW' });
    return reply({ ok: true });
  } catch (error) { return reply({ ok: false }); }
  finally { if (lock.hasLock()) lock.releaseLock(); }
}
