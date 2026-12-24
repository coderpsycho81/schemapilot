# Your first database

This takes about ten minutes. You design a small library database and get its SQL. You need no experience. The
[Academy](../../README.md#features) teaches the same ideas step by step, inside the editor.

[Türkçe](ilk-veritabaniniz.md)

## 1. Create a table

A **table** is a list of one kind of thing. Every row is one item, and every column is a detail about it.

1. Open SchemaPilot and choose **Start designing**.
2. Select **Add table** and name it `authors`.
3. The table already has an `id` column. It is the **primary key**, a number that identifies each row.
4. Select **Add column** and name it `name`. Choose VARCHAR as its type, which means short text.

## 2. Add a second table

Add another table named `books`, with a `title` column (VARCHAR) and a `published_on` column (DATE).

## 3. Connect the tables

An author can write many books. This is a **one-to-many** relationship.

1. Select **Add relationship**.
2. Choose `authors` as the first table, `books` as the second, and one-to-many.

`books` now has an `author_id` column. It is a **foreign key**: it holds the `id` of the author.

## 4. Get the SQL

Open the **SQL** panel and choose your database. The SQL creates the tables you designed. Copy it, or download it, and
run it in your database tool.

## 5. Check your design

Open the **Schema Inspector**. It lists errors and possible improvements, and explains each one.

## 6. Keep a copy

Projects are saved in this browser. For a backup, open **Import and export** and choose the JSON project file. You can
import it again on the projects page.
