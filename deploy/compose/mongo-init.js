// Runs once, when the database volume is empty: the application gets its own
// user that can only read and write the application database.
db.getSiblingDB("quickforms").createUser({
    user: process.env.MONGO_APP_USERNAME,
    pwd: process.env.MONGO_APP_PASSWORD,
    roles: [{ role: "readWrite", db: "quickforms" }]
});
