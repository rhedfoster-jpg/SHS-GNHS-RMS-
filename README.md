# SHS Personnel Records

Local Node.js and SQLite prototype for SHS personnel records.

## Start

Use Node.js 24 or newer. Double-click Start SHS Records.cmd and keep its window open. Open http://127.0.0.1:3001/ in your desktop browser.

Alternatively run node server.js from this folder and open the address printed in the terminal. The default port is 3000. Set PORT to choose another port and RECORDS_DB to use a different SQLite file. The database is created on first startup.

## Records and workflows

The application includes personal information, employment, education, eligibility, training, performance, leave applications, SF2 submissions, SF6 submissions, travel clearances, school clearances and the document register.

Administrators can edit profiles and records, approve or reject leave applications, approve or return SF2 and SF6 submissions, and approve travel and school clearances. Returned submissions can be revised and resubmitted. Individual profile pages display current records and recorded activity.

Reports can be filtered by module and personnel and downloaded as PDF or Excel. PDF export uses a basic text font and replaces unsupported characters. QR account cards can be selected and printed in bulk.

Attendance is removed from the workspace. Existing attendance rows are retained in the database and omitted from the application view.

## Limitations

The role selector remains a preview. QR codes contain identifiers and do not sign users in. Authentication and authorization are not implemented. The prototype should not be deployed online or used with real personnel information until a qualified specialist completes and verifies production protections. Initial records are fictional samples. The document register stores references, with no file uploads.

## Tests

Run node --test from the project folder. Tests use a temporary database and cover records, submission decisions, QR dimensions and report file formats.

## Service credits

The Service Credits module records a service period, date earned, credit amount, reference and notes for each person. The individual Personnel profile page displays the entries and their total. Service credits are included in reports. Personnel preview displays the selected person's records.
