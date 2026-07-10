import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { Order } from '../orders/order.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) email: string;
  @Column() passwordHash: string;
  @Column() firstName: string;
  @Column() lastName: string;
  @Column({ default: 'customer' }) role: string;
  @Column({ nullable: true }) refreshTokenHash: string;
  @CreateDateColumn() createdAt: Date;
  @OneToMany(() => Order, (o) => o.user) orders: Order[];
}
