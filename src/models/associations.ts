import { Author } from './sequelize/author';
import { Book } from './sequelize/book';
import { BookCategory } from './sequelize/book-category';
import { Category } from './sequelize/category';
import { BorrowRecord } from './sequelize/borrow-record';
import { User } from './sequelize/user';

let associationsInitialized = false;

export function initializeAssociations(): void {
  if (associationsInitialized) {
    return;
  }

  Author.hasMany(Book, {
    as: 'books',
    foreignKey: 'authorId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  Book.belongsTo(Author, { as: 'author', foreignKey: 'authorId' });
  Book.belongsToMany(Category, {
    as: 'categories',
    through: BookCategory,
    foreignKey: 'bookId',
    otherKey: 'categoryId',
  });
  Category.belongsToMany(Book, {
    as: 'books',
    through: BookCategory,
    foreignKey: 'categoryId',
    otherKey: 'bookId',
  });
  User.hasMany(BorrowRecord, {
    as: 'borrowRecords',
    foreignKey: 'userId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  BorrowRecord.belongsTo(User, { as: 'user', foreignKey: 'userId' });
  Book.hasMany(BorrowRecord, {
    as: 'borrowRecords',
    foreignKey: 'bookId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  BorrowRecord.belongsTo(Book, { as: 'book', foreignKey: 'bookId' });

  associationsInitialized = true;
}
