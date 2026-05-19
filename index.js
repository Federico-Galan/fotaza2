const express = require("express");
const app = express();
const port = process.env.PORT || 3000;
const pug = require("pug"); 

// Middleware
app.use(express.static("public"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set("view engine", "pug");
app.set("views", "./src/views");


//routes
const userRoutes = require("./src/routes/user"); //users
const galleryRoutes = require("./src/routes/galerry");
const indexRoutes = require("./src/routes/home");

app.use(indexRoutes);
app.use(userRoutes);
app.use(galleryRoutes);


app.use((req, res) => {
  res.status(404).send("404 Not Found"); 
});

app.listen(port, () => {
  console.log(`Pagina Express inciada en http://localhost:${port}`);
});
