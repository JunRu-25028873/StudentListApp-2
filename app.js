const path = require('path');
const fs = require('fs');
const express = require('express');
const mysql = require('mysql2');
const multer = require('multer');

const app = express();
const port = process.env.PORT || 3000;

const dbHost = process.env.DB_HOST || 'localhost';
const dbUser = process.env.DB_USER || 'root';
const dbPassword = process.env.DB_PASSWORD || 'cjr12345';
const dbName = process.env.DB_NAME || 'studentdb';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'view'));
app.use(express.urlencoded({ extended: true }));

const uploadDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadDir));

let pool;
const adminPool = mysql.createPool({
    host: dbHost,
    user: dbUser,
    password: dbPassword,
    waitForConnections: true,
    connectionLimit: 1
});

const initDatabase = () => {
    adminPool.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``, (dbError) => {
        if (dbError) {
            console.error('Failed to create database:', dbError.message);
            process.exit(1);
        }

        adminPool.query(`CREATE TABLE IF NOT EXISTS \`${dbName}\`.student (
            studentId INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            dob DATE NOT NULL,
            contact VARCHAR(255) NOT NULL,
            image TEXT
        )`, (tableError) => {
            if (tableError) {
                console.error('Failed to create student table:', tableError.message);
                process.exit(1);
            }

            pool = mysql.createPool({
                host: dbHost,
                user: dbUser,
                password: dbPassword,
                database: dbName,
                waitForConnections: true,
                connectionLimit: 10
            });

            startServer();
        });
    });
};

const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        cb(null, 'uploads/');
    },

    filename: function(req, file, cb) {
        cb(null,
            Date.now() +
            path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage
});

app.get('/', (req, res) => {
    pool.query('SELECT * FROM student ORDER BY studentId DESC', (error, students) => {
        if (error) {
            console.error(error);
            return res.render('index', { students: [] });
        }

        res.render('index', { students });
    });
});

app.get('/addStudent', (req, res) => {
    res.render('addStudent');
});

// Redirect requests that were previously prefixed with /StudentListApp
app.use((req, res, next) => {
    if (req.path.startsWith('/StudentListApp')) {
        const newPath = req.path.replace(/^\/StudentListApp/, '') || '/';
        return res.redirect(newPath);
    }
    next();
});

// ensure uploads directory exists
if (!fs.existsSync(path.join(__dirname, 'uploads'))) {
    fs.mkdirSync(path.join(__dirname, 'uploads'));
}

app.post('/addStudent', upload.single('photo'), (req, res) => {
    const photo = req.file ? req.file.filename : null;
    const { name, dob, contact, image } = req.body;
    // prefer uploaded file name; fall back to image URL input or null
    const photoToStore = photo || image || null;
    const sql = 'INSERT INTO student (name, dob, contact, image) VALUES (?, ?, ?, ?)';

    pool.query(sql, [name, dob, contact, photoToStore], (error) => {
        if (error) {
            console.error('Add student error:', error.message);
            return res.send(`Error adding student: ${error.message}`);
        }

        res.redirect('/');
    });
});

// Edit student - show form
app.get('/edit/:id', (req, res) => {
    const id = req.params.id;
    pool.query('SELECT * FROM student WHERE studentId = ?', [id], (err, results) => {
        if (err) {
            console.error('Fetch student error:', err.message);
            return res.status(500).send('Database error');
        }

        if (!results || results.length === 0) {
            return res.status(404).send('Student not found');
        }

        const student = results[0];
        res.render('editStudent', { student });
    });
});

// Edit student - handle form submit
app.post('/edit/:id', upload.single('photo'), (req, res) => {
    const id = req.params.id;
    const { name, dob, contact, image } = req.body;
    // prefer uploaded file name; fall back to image URL input or null
    const photo = req.file ? req.file.filename : (image || null);
    const sql = 'UPDATE student SET name = ?, dob = ?, contact = ?, image = ? WHERE studentId = ?';
    pool.query(sql, [name, dob, contact, photo, id], (err) => {
        if (err) {
            console.error('Update student error:', err.message);
            return res.status(500).send('Failed to update student');
        }

        res.redirect('/');
    });
});

// Delete student
app.get('/delete/:id', (req, res) => {
    const id = req.params.id;
    pool.query('DELETE FROM student WHERE studentId = ?', [id], (err) => {
        if (err) {
            console.error('Delete student error:', err.message);
            return res.status(500).send('Failed to delete student');
        }

        res.redirect('/');
    });
});

const startServer = () => {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
};

initDatabase();