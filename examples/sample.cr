# Sample Crystal file for testing the language server

class Person
  property name : String
  property age : Int32

  def initialize(@name : String, @age : Int32)
  end

  def greet
    "Hello, I'm #{@name} and I'm #{@age} years old."
  end

  def have_birthday
    @age += 1
    "Happy birthday! Now I'm #{@age}."
  end
end

class Calculator
  def add(a : Int32, b : Int32) : Int32
    a + b
  end

  def multiply(a : Int32, b : Int32) : Int32
    a * b
  end

  def divide(a : Float64, b : Float64) : Float64
    raise DivisionByZeroError.new if b == 0
    a / b
  end
end

# Module for string utilities
module StringUtils
  extend self

  def capitalize(text : String) : String
    text.capitalize
  end

  def reverse(text : String) : String
    text.reverse
  end

  def is_palindrome?(text : String) : Bool
    clean_text = text.downcase.gsub(/[^a-z0-9]/, "")
    clean_text == clean_text.reverse
  end
end

# Main program
def main
  person = Person.new("Alice", 30)
  puts person.greet
  puts person.have_birthday

  calc = Calculator.new
  puts "2 + 3 = #{calc.add(2, 3)}"
  puts "4 * 5 = #{calc.multiply(4, 5)}"
  puts "10 / 2 = #{calc.divide(10.0, 2.0)}"

  text = "Crystal Programming"
  puts StringUtils.capitalize(text)
  puts StringUtils.reverse(text)
  puts "Palindrome test: #{StringUtils.is_palindrome?("racecar")}"
end

# Run the program
main