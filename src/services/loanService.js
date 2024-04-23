const { Loan, Equipment, User } = require('../models');

class LoanService {
  async createLoan(lenderId, { equipmentId, borrowerId, dueDate, notes }) {
    const equipment = await Equipment.findOne({
      where: { id: equipmentId, userId: lenderId }
    });

    if (!equipment) {
      const error = new Error('Equipment not found or not owned by you');
      error.status = 404;
      throw error;
    }

    if (equipment.status !== 'available') {
      const error = new Error('Equipment is not available for lending');
      error.status = 400;
      throw error;
    }

    const borrower = await User.findByPk(borrowerId);
    if (!borrower) {
      const error = new Error('Borrower not found');
      error.status = 404;
      throw error;
    }

    const areFriends = await this.checkFriendship(lenderId, borrowerId);
    if (!areFriends) {
      const error = new Error('You can only lend to friends');
      error.status = 403;
      throw error;
    }

    const loan = await Loan.create({
      equipmentId,
      lenderId,
      borrowerId,
      dueDate: dueDate ? new Date(dueDate) : null,
      notes,
      status: 'active'
    });

    await equipment.update({ status: 'on_loan' });

    return this.getLoanWithDetails(loan.id);
  }

  async checkFriendship(userId1, userId2) {
    const user = await User.findByPk(userId1);
    const friends = user.friends || [];
    return friends.includes(userId2);
  }

  async getLoanWithDetails(loanId) {
    return Loan.findByPk(loanId, {
      include: [
        { model: Equipment, as: 'equipment' },
        { model: User, as: 'lender', attributes: ['id', 'username', 'email'] },
        { model: User, as: 'borrower', attributes: ['id', 'username', 'email'] }
      ]
    });
  }

  async getUserLoans(userId, type, status) {
    const where = {};
    
    if (type === 'lent') {
      where.lenderId = userId;
    } else if (type === 'borrowed') {
      where.borrowerId = userId;
    } else {
      where[require('sequelize').Op.or] = [
        { lenderId: userId },
        { borrowerId: userId }
      ];
    }

    if (status) {
      where.status = status;
    }

    return Loan.findAll({
      where,
      include: [
        { model: Equipment, as: 'equipment' },
        { model: User, as: 'lender', attributes: ['id', 'username', 'email'] },
        { model: User, as: 'borrower', attributes: ['id', 'username', 'email'] }
      ],
      order: [['createdAt', 'DESC']]
    });
  }

  async returnLoan(loanId, userId) {
    const loan = await this.getLoanWithDetails(loanId);

    if (!loan) {
      const error = new Error('Loan not found');
      error.status = 404;
      throw error;
    }

    if (loan.lenderId !== userId && loan.borrowerId !== userId) {
      const error = new Error('Unauthorized to modify this loan');
      error.status = 403;
      throw error;
    }

    if (loan.status !== 'active') {
      const error = new Error('Loan is not active');
      error.status = 400;
      throw error;
    }

    await loan.update({
      status: 'returned',
      returnedAt: new Date()
    });

    await Equipment.update(
      { status: 'available' },
      { where: { id: loan.equipmentId } }
    );

    return this.getLoanWithDetails(loanId);
  }

  async getOverdueLoans(userId) {
    const { Op } = require('sequelize');
    
    return Loan.findAll({
      where: {
        lenderId: userId,
        status: 'active',
        dueDate: {
          [Op.lt]: new Date()
        }
      },
      include: [
        { model: Equipment, as: 'equipment' },
        { model: User, as: 'borrower', attributes: ['id', 'username', 'email'] }
      ],
      order: [['dueDate', 'ASC']]
    });
  }

  async getLoanStatistics(userId) {
    const { Op, fn, col, literal } = require('sequelize');

    const totalLent = await Loan.count({ where: { lenderId: userId } });
    const totalBorrowed = await Loan.count({ where: { borrowerId: userId } });
    const activeLent = await Loan.count({ where: { lenderId: userId, status: 'active' } });
    const activeBorrowed = await Loan.count({ where: { borrowerId: userId, status: 'active' } });

    const mostBorrowedItems = await Loan.findAll({
      where: { lenderId: userId },
      attributes: [
        'equipmentId',
        [fn('COUNT', col('equipmentId')), 'borrowCount']
      ],
      include: [{ model: Equipment, as: 'equipment', attributes: ['name'] }],
      group: ['equipmentId', 'equipment.id'],
      order: [[literal('borrowCount'), 'DESC']],
      limit: 5
    });

    const reliableBorrowers = await Loan.findAll({
      where: {
        lenderId: userId,
        status: 'returned'
      },
      attributes: [
        'borrowerId',
        [fn('COUNT', col('borrowerId')), 'returnCount']
      ],
      include: [{ model: User, as: 'borrower', attributes: ['id', 'username'] }],
      group: ['borrowerId', 'borrower.id'],
      order: [[literal('returnCount'), 'DESC']],
      limit: 5
    });

    return {
      totalLent,
      totalBorrowed,
      activeLent,
      activeBorrowed,
      mostBorrowedItems,
      reliableBorrowers
    };
  }
}

module.exports = new LoanService();
