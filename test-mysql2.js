const mysql = require('mysql2');

const connection = mysql.createConnection({
  host: '193.203.168.101',
  port: 3306,
  user: 'u359364974_DMS',
  password: '@Fatindash12',
  database: 'u359364974_DMS',
  connectTimeout: 10000
});

console.log('Connecting with raw mysql2 driver...');
connection.connect((err) => {
  if (err) {
    console.error('Raw MySQL Error Details:', err);
    process.exit(1);
  }
  console.log('Successfully connected with mysql2!');
  connection.query('SELECT COUNT(*) AS count FROM Company', (qErr, results) => {
    if (qErr) console.error('Query Error:', qErr);
    else console.log('Query Result:', results);
    connection.end();
  });
});
