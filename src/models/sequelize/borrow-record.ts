import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../../config/sequelize';
import type { BorrowStatus } from '../../types/borrow-record';
import type { Book } from './book';
import type { User } from './user';

export class BorrowRecord extends Model<
  InferAttributes<BorrowRecord>,
  InferCreationAttributes<BorrowRecord>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare bookId: string;
  declare borrowedAt: Date;
  declare dueDate: Date;
  declare returnedAt: CreationOptional<Date | null>;
  declare status: CreationOptional<BorrowStatus>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare user?: NonAttribute<User>;
  declare book?: NonAttribute<Book>;
}

BorrowRecord.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    bookId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'book_id',
      references: { model: 'books', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    borrowedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'borrowed_at',
    },
    dueDate: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'due_date',
    },
    returnedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'returned_at',
    },
    status: {
      type: DataTypes.ENUM('active', 'returned'),
      allowNull: false,
      defaultValue: 'active',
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
    tableName: 'borrow_records',
    timestamps: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['book_id'] },
      { fields: ['status'] },
    ],
  },
);
