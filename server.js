const express = require('express');
const path = require('path');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();

//  Middleware first
app.use(express.json());

//  Database connection
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Root',
  database: 'rijschool_theorie'
});

connection.connect(err => {
  if (err) throw err;
  console.log('Verbonden met MySQL rijschool_theorie');
});

//  Middleware voor authenticatie
const authenticate = (req, res, next) => {
  const token = req.header('Authorization');
  if (!token) return res.status(401).send('Toegang geweigerd');

  try {
    const verified = jwt.verify(token, 'geheimeSleutel');
    req.student = verified;
    next();
  } catch (err) {
    res.status(400).send('Ongeldig token');
  }
};

//  Registreren
app.post('/registreren', async (req, res) => {
  const { naam, email, wachtwoord } = req.body;
  if (!naam || !email || !wachtwoord) {
    return res.status(400).send('Alle velden zijn verplicht');
  }

  try {
    const hashedPassword = await bcrypt.hash(wachtwoord, 10);
    connection.query(
      'INSERT INTO Studenten (naam, email, wachtwoord) VALUES (?, ?, ?)',
      [naam, email, hashedPassword],
      (err) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).send('Dit e-mailadres is al geregistreerd');
          }
          return res.status(500).send('Fout bij registreren');
        }
        res.status(201).send('Student succesvol geregistreerd');
      }
    );
  } catch (err) {
    res.status(500).send('Fout bij registreren');
  }
});

//  Inloggen
app.post('/inloggen', (req, res) => {
  const { email, wachtwoord } = req.body;

  connection.query(
    'SELECT * FROM Studenten WHERE email = ?',
    [email],
    async (err, results) => {
      if (err) return res.status(500).send(err);
      if (results.length === 0) return res.status(400).send('Student niet gevonden');

      const student = results[0];
      const geldigWachtwoord = await bcrypt.compare(wachtwoord, student.wachtwoord);
      if (!geldigWachtwoord) return res.status(400).send('Ongeldig wachtwoord');

      const token = jwt.sign({ id: student.id }, 'geheimeSleutel');
      res.json({ token });
    }
  );
});

//  Theorievragen routes
function mapQuestion(row) {
  return {
    question: row.vraag,
    answers: [row.optie_a, row.optie_b, row.optie_c],
    correct: row.correct_antwoord === 'A' ? 0 :
             row.correct_antwoord === 'B' ? 1 : 2,
    image: row.afbeelding 
      ? `/images/verkeersborden/${row.afbeelding}` 
      : null
  };
}

app.get('/theorievragen', (req, res) => {
  connection.query('SELECT * FROM theorievragen', (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results.map(mapQuestion));
  });
});

app.get('/theorievragen/regels', (req, res) => {
  connection.query('SELECT * FROM theorievragen WHERE bord_id IS NULL', (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results.map(mapQuestion));
  });
});

app.get('/theorievragen/borden', (req, res) => {
  const sql = `
    SELECT t.*, v.afbeelding
    FROM theorievragen t
    LEFT JOIN verkeersborden v ON t.bord_id = v.id
    WHERE t.bord_id IS NOT NULL
  `;
  connection.query(sql, (err, results) => {
    if (err) return res.status(500).send(err);
    res.json(results.map(mapQuestion));
  });
});

//  Quiz Resultaten
app.post('/results', authenticate, (req, res) => {
  const { category, score, total, percentage } = req.body;
  const student_id = req.student.id;

  connection.query(
    'INSERT INTO quiz_results (student_id, category, score, total, percentage) VALUES (?, ?, ?, ?, ?)',
    [student_id, category, score, total, percentage],
    (err) => {
      if (err) return res.status(500).send('Fout bij opslaan van resultaat');
      res.status(201).send('Resultaat succesvol opgeslagen');
    }
  );
});

app.get('/results', authenticate, (req, res) => {
  const student_id = req.student.id;

  connection.query(
    'SELECT * FROM quiz_results WHERE student_id = ? ORDER BY created_at DESC',
    [student_id],
    (err, results) => {
      if (err) return res.status(500).send('Fout bij ophalen van resultaten');
      res.json(results);
    }
  );
});

//  Static middleware LAST
app.use(express.static(path.join(__dirname, 'public')));

//  Root route LAST
app.post('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server draait op poort ${PORT}`));