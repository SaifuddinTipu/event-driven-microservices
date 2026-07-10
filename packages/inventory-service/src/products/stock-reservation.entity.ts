import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('stock_reservations')
export class StockReservation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() orderId: string;
  @Column() productId: string;
  @Column('int') quantity: number;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
}
