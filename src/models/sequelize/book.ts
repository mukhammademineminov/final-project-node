import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import type { Author } from './author';
import type { Category } from './category';
import type { BorrowRecord } from './borrow-record';
import { sequelize } from '../../config/sequelize';

export class Book extends Model<
  InferAttributes<Book>,
  InferCreationAttributes<Book>
> {
  declare id: CreationOptional<string>;
  declare title: string;
  declare isbn: string;
  declare publishedYear: CreationOptional<number | null>;
  declare totalCopies: number;
  declare availableCopies: number;
  declare authorId: string;
  declare author?: NonAttribute<Author>;
  declare categories?: NonAttribute<Category[]>;
  declare borrowRecords?: NonAttribute<BorrowRecord[]>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Book.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    isbn: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    publishedYear: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'published_year',
    },
    totalCopies: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'total_copies',
      validate: { min: 0 },
    },
    availableCopies: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'available_copies',
      validate: { min: 0 },
    },
    authorId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'author_id',
      references: { model: 'authors', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'books',
    timestamps: true,
    indexes: [
      { fields: ['title'] },
      { fields: ['author_id'] },
    ],
  },
);
