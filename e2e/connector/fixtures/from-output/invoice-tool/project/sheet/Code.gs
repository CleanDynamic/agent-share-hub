// In the sheet: Extensions, Apps Script. Set TOKEN in Project settings, Script properties.
// Deploy as a web app that runs as you and that anyone with the address can call.
function doPost(e) {
  const sent = JSON.parse(e.postData.contents);
  if (sent.token !== PropertiesService.getScriptProperties().getProperty("TOKEN")) return ContentService.createTextOutput("no");
  const book = SpreadsheetApp.getActive();
  let tab = book.getSheetByName(sent.tab);
  if (!tab) {
    tab = book.insertSheet(sent.tab);
    tab.appendRow(sent.columns);
    tab.setFrozenRows(1);
    tab.getRange("A:A").setNumberFormat("@");
  }
  tab.appendRow(sent.row);
  return ContentService.createTextOutput("added");
}
