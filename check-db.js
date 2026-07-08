const mysql = require('mysql2');
const dbHost = process.env.DB_HOST || 'localhost';
const dbUser = process.env.DB_USER || 'root';
const dbPassword = process.env.DB_PASSWORD || 'cjr12345';
const dbName = process.env.DB_NAME || 'studentdb';

const pool = mysql.createPool({
  host: dbHost,
  user: dbUser,
  password: dbPassword,
  database: dbName,
  waitForConnections: true,
  connectionLimit: 1
});

pool.getConnection((err, conn) => {
  if (err) {
    console.error('CONNECTION_ERROR:', err.message);
    process.exit(1);
  }

  conn.query('SHOW TABLES', (error, rows) => {
    if (error) {
      console.error('SHOW_TABLES_ERROR:', error.message);
      conn.release();
      process.exit(1);
    }

    console.log('TABLES:', rows);

    conn.query('DESCRIBE student', (describeErr, describeRows) => {
      if (describeErr) {
        console.error('DESCRIBE_ERROR:', describeErr.message);
      } else {
        console.log('STUDENT_SCHEMA:', describeRows);
      }
      conn.release();
      process.exit(0);
    });
  });
});
