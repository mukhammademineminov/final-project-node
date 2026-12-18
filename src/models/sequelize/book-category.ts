import {
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../config/sequelize';

export class BookCategory extends Model<
  InferAttributes<BookCategory>,
  InferCreationAttributes<BookCategory>
> {
  declare bookId: string;
  declare categoryId: string;
}

BookCategory.init(
  {
    bookId: {
      type: DataTypes.UUID,
      primaryKey: true,
      field: 'book_id',
      references: { model: 'books', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    categoryId: {
      type: DataTypes.UUID,
      primaryKey: true,
      field: 'category_id',
      references: { model: 'categories', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
  },
  {
    sequelize,
    tableName: 'book_categories',
    timestamps: false,
    indexes: [{ fields: ['category_id'] }],
  },
);
