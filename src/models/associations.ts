import { Author } from './sequelize/author';
import { Book } from './sequelize/book';
import { BookCategory } from './sequelize/book-category';
import { Category } from './sequelize/category';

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

  associationsInitialized = true;
}
